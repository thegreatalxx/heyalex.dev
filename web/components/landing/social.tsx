"use client";

import { LuGlobe, LuMail } from "react-icons/lu";
import { SiBuymeacoffee, SiInstagram } from "react-icons/si";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "@/components/shared/site-icons";
import {
  pingConfig,
  pingSectionConfig,
  socialSectionConfig,
  socialsConfig,
} from "@/config/socials";
import type { SocialIcon, SocialLink } from "@/config/types";
import { trackEvent } from "@/lib/analytics";
import { playCopySound } from "@/lib/copy-sound";
import Peerlist from "@/public/peerlist";
import Gmail from "@/public/stacks/gmail";
import X from "@/public/x-icon";
import { Kbd } from "@/components/ui/kbd";
import { FaReddit } from "react-icons/fa";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ClaudeIcon, OpenAIIcon } from "@/components/ui/ask-ai";
import { CopyStatusIcon } from "@/components/shared/copy-status-icon";

const enabledInOrder = (items: SocialLink[]) =>
  items
    .filter((item) => item.enabled !== false)
    .sort((a, b) => a.order - b.order);

const sortedSocials = enabledInOrder(socialsConfig);
const sortedPings = enabledInOrder(pingConfig);

function SocialIconNode({
  icon,
  size = 18,
}: {
  icon: SocialIcon;
  size?: number;
}) {
  switch (icon) {
    case "github":
      return (
        <Image src="/github.svg" alt="GitHub" width={size} height={size} />
      );
    case "x":
      return <X size={String(size)} color="currentColor" />;
    case "peerlist":
      return <Peerlist size={String(size)} />;
    case "discord":
      return (
        <Image src="/discord.svg" alt="Discord" width={size} height={size} />
      );
    case "gmail":
      return <Gmail size={String(size)} />;
    case "mail":
      return <LuMail size={size} />;
    case "web":
      return <LuGlobe size={size} />;
    case "instagram":
      return <SiInstagram size={size} />;
    case "coffee":
      return <SiBuymeacoffee size={size} />;
    case "reddit":
      return <FaReddit size={size} className="fill-orange-500" />;
    case "claude":
      return <ClaudeIcon width={size} height={size} aria-hidden="true" />;
    case "chatgpt":
      return <OpenAIIcon width={size} height={size} aria-hidden="true" />;
    default:
      return null;
  }
}

const Social = () => {
  const [copied, setCopied] = useState<Record<string, boolean>>({});

  const copyEnabled = useMemo(
    () =>
      sortedSocials.filter((item) => item.action === "copy" && item.copyValue),
    [],
  );

  const handleCopy = (social: SocialLink, method: "click" | "shortcut_key" = "click") => {
    if (!social.copyValue) {
      return;
    }

    navigator.clipboard
      .writeText(social.copyValue)
      .then(() => playCopySound())
      .catch(() => {});
    trackEvent("social_handle_copied", {
      platform: social.platform,
      handle: social.handle,
      method,
      location: "social_section",
    });
    setCopied((prev) => ({ ...prev, [social.id]: true }));
    setTimeout(() => {
      setCopied((prev) => ({ ...prev, [social.id]: false }));
    }, 2000);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }

      const target = copyEnabled.find(
        (item) => item.shortcutKey?.toLowerCase() === e.key.toLowerCase(),
      );

      if (!target) {
        return;
      }

      e.preventDefault();
      handleCopy(target, "shortcut_key");
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [copyEnabled]);

  const renderLink = (social: SocialLink) => {
    const isCopyAction = social.action === "copy";

    const cellContent = (
      <div
        className="micro-transition relative no-js-visible flex items-center gap-3 overflow-hidden p-4 max-sm:border-r-0 group-hover:bg-muted/10 group-focus-visible:bg-muted/10 "
      >
        <div className="blueprint-bg pointer-events-none absolute inset-0 opacity-45 micro-transition group-hover:opacity-100 group-focus-visible:opacity-100" />

        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-muted-foreground/5 micro-transition group-hover:ring-muted-foreground/10 group-focus-visible:ring-ring" />

        <div className="relative z-10 flex w-full items-center gap-3">
          <div className="micro-transition relative flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-background text-muted-foreground group-hover:text-foreground group-focus-visible:text-foreground group-hover:-translate-y-0.5 group-focus-visible:-translate-y-0.5">
            <SocialIconNode icon={social.icon} size={18} />
            <div className="pointer-events-none absolute inset-0 rounded-sm ring-1 ring-inset ring-muted-foreground/5" />
          </div>

          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium leading-none">
              {social.platform}
            </span>
            <span className="mt-1 truncate font-mono text-xs text-muted-foreground">
              {social.handle}
            </span>
          </div>

          {isCopyAction ? (
            <div className="ml-auto">
              <CopyStatusIcon
                status={copied[social.id] ? "copied" : "idle"}
                className="text-muted-foreground micro-transition group-hover:text-foreground group-focus-visible:text-foreground"
              />
            </div>
          ) : (
            <ArrowUpRight className="ml-auto size-3.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 text-muted-foreground/30 micro-transition group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-primary group-focus-visible:translate-x-0.5 group-focus-visible:translate-y-0.5 group-focus-visible:text-primary" />
          )}
        </div>
      </div>
    );

    if (isCopyAction) {
      return (
        <Tooltip key={social.id}>
          <TooltipTrigger asChild>
            <button
              onClick={() => handleCopy(social, "click")}
              className="group micro-press block w-full text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
            >
              {cellContent}
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="gap-1 flex items-center">
              {copied[social.id] ? "Copied!" : social.tooltipDefault}
              {social.shortcutKey ? <Kbd>{social.shortcutKey}</Kbd> : null}
            </p>
          </TooltipContent>
        </Tooltip>
      );
    }

    return (
      <Tooltip key={social.id}>
        <TooltipTrigger asChild>
          <Link
            href={social.href ?? "#"}
            target={social.action === "external" ? "_blank" : undefined}
            rel={social.action === "external" ? "noopener noreferrer" : undefined}
            onClick={() => {
              trackEvent("social_link_clicked", {
                platform: social.platform,
                url: social.href ?? "",
                location: "social_section",
              });
            }}
            className="group micro-press block focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
          >
            {cellContent}
          </Link>
        </TooltipTrigger>
        <TooltipContent>
          <p>{social.tooltipDefault ?? social.platform}</p>
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <section className="cv-auto no-js-visible border-t border-dashed pt-6">
      <h2 className="section-heading">{socialSectionConfig.title}</h2>

      <div className="grid grid-cols-2 -mb-px overflow-hidden max-sm:grid-cols-1">
        {sortedSocials.map(renderLink)}
      </div>

      {sortedPings.length > 0 ? (
        <>
          <h3 className="section-heading mt-6">{pingSectionConfig.title}</h3>
          <div className="grid grid-cols-2 -mb-px overflow-hidden max-sm:grid-cols-1">
            {sortedPings.map(renderLink)}
          </div>
        </>
      ) : null}
    </section>
  );
};

export default Social;
