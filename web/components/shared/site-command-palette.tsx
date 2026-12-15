"use client";

import {
  BookmarkCheckIcon,
  FolderOpen,
  Home,
  Link,
} from "@/components/shared/site-icons";
import { FaGithub } from "react-icons/fa6";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  CommandPalette,
  type CommandPaletteGroup,
  type CommandPaletteItem,
} from "@/components/ui/command-palette";
import projectFavicons from "@/config/project-favicons.generated.json";
import { projectsConfig } from "@/config/projects";
import { bannerClientConfig, siteUrl } from "@/config/site-client";
import type { Project } from "@/config/types";
import { playCopySound } from "@/lib/copy-sound";
import { cn } from "@/lib/utils";

const faviconByProject = new Map<string, string>(
  Object.entries(projectFavicons as Record<string, string>),
);

function ProjectIcon({
  src,
  tone,
}: {
  src?: string;
  tone?: Project["faviconTone"];
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <FolderOpen aria-hidden className="size-4" />;
  }

  return (
    <Image
      src={src}
      alt=""
      width={16}
      height={16}
      className={cn(
        "size-4 rounded-sm object-contain",
        tone === "dark" && "dark:invert",
        tone === "light" && "invert dark:invert-0",
      )}
      unoptimized
      onError={() => setFailed(true)}
    />
  );
}

/**
 * The site-wide command palette, mounted once in the header. Every route is a
 * couple of keystrokes away — top-level pages, each showcase component, each
 * case study — plus theme controls and quick actions.
 */
export function SiteCommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();

  const groups = useMemo<CommandPaletteGroup[]>(() => {
    const go = (href: string) => () => router.push(href);

    const projectItems: CommandPaletteItem[] = projectsConfig.map((project) => ({
      id: `project-${project.id}`,
      label: project.title,
      icon: (
        <ProjectIcon
          src={faviconByProject.get(project.id)}
          tone={project.faviconTone}
        />
      ),
      keywords: ["project", "case study", project.category, project.id],
      onSelect: go(`/work/${project.id}`),
    }));

    return [
      {
        label: "Navigate",
        items: [
          {
            id: "go-home",
            label: "Home",
            icon: <Home className="size-4" />,
            keywords: ["landing", "start", "top"],
            onSelect: go("/"),
          },
          {
            id: "go-resume",
            label: "Résumé",
            icon: <BookmarkCheckIcon className="size-4" />,
            keywords: ["cv", "resume", "hire", "job"],
            onSelect: () => {
              // /resume is served by the main worker, not Next, so load it as a page.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/resume";
            },
          },
        ],
      },
      { label: "Projects", items: projectItems },
      {
        label: "Actions",
        items: [
          {
            id: "open-github",
            label: "Open GitHub",
            icon: <FaGithub className="size-4" />,
            badge: "external",
            keywords: ["repo", "source", "repository", "code", "stars"],
            onSelect: () =>
              window.open(bannerClientConfig.openSourceUrl, "_blank"),
          },
          {
            id: "copy-url",
            label: "Copy site URL",
            icon: <Link className="size-4" />,
            keywords: ["link", "share", "address", "copy"],
            onSelect: () => {
              navigator.clipboard
                ?.writeText(siteUrl)
                .then(() => playCopySound())
                .catch(() => {});
            },
          },
        ],
      },
    ];
  }, [router]);


  return (
    <CommandPalette
      groups={groups}
      open={open}
      onOpenChange={onOpenChange}
      recents
      hotkey={false}
    />
  );
}
