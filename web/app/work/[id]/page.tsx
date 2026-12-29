import "@/app/prose.css";
import { MotionProvider } from "@/components/shared/motion-provider";
import { ogCard } from "@/config/project-media";
import { projectsConfig } from "@/config/projects";
import { siteConfig } from "@/config/site";
import type { Project } from "@/config/types";
import { markdownComponents } from "@/lib/markdown/markdown-components";
import { buildProjectJsonLd } from "@/lib/project-json-ld";
import { getNpmWeeklyDownloads } from "@/lib/npm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkdownAsync } from "react-markdown";
import remarkGfm from "remark-gfm";
import { ProjectContent } from "./project-content";

// Fully static: every project page is built at deploy time (the Cloudflare
// cache is read-only), and an unknown id is a plain 404.
export const dynamicParams = false;

function getEnabledProjects(): Project[] {
  return projectsConfig.filter((p) => p.enabled !== false);
}

function getEnabledProject(id: string): Project | undefined {
  return getEnabledProjects().find((p) => p.id === id);
}

export async function generateStaticParams() {
  return getEnabledProjects().map((project) => ({
    id: project.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const project = getEnabledProject(resolvedParams.id);

  if (!project) {
    return {
      title: "Project Not Found",
    };
  }

  const url = `${siteConfig.meta.url}/work/${project.id}`;
  const title = `${project.title}: ${project.tagline}`;
  const card = { ...ogCard(project.id), alt: title };

  return {
    title,
    description: project.description,
    keywords: [
      ...siteConfig.meta.keywords,
      ...project.tags,
      "portfolio project",
      "developer project",
    ],
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "article",
      url,
      title,
      description: project.description,
      siteName: siteConfig.meta.shortTitle,
      images: [card],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: project.description,
      creator: siteConfig.meta.twitterCreator,
      images: [card],
    },
  };
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const project = getEnabledProject(resolvedParams.id);

  if (!project) {
    notFound();
  }

  const [weeklyDownloads, renderedContent] = await Promise.all([
    project.npmPackage
      ? getNpmWeeklyDownloads(project.npmPackage)
      : Promise.resolve(null),
    project.content
      ? MarkdownAsync({
          remarkPlugins: [remarkGfm],
          components: markdownComponents,
          children: project.content,
        })
      : Promise.resolve(null),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildProjectJsonLd(project)).replace(/</g, "\\u003c"),
        }}
      />
      <MotionProvider>
        <ProjectContent
          project={project}
          weeklyDownloads={weeklyDownloads}
          renderedContent={renderedContent}
        />
      </MotionProvider>
    </>
  );
}
