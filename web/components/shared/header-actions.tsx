"use client";

import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import dynamic from "next/dynamic";
import { bannerClientConfig } from "@/config/site-client";
import { trackEvent } from "@/lib/analytics";
import { Search } from "@/components/shared/site-icons";
import Link from "next/link";
import { useEffect, useState } from "react";
import { navigationConfig } from "@/config/navigation";
import { FaGithub } from "react-icons/fa6";
import { SiteSticker } from "@/components/shared/site-sticker";
import styles from "./site-header.module.css";

const SiteCommandPalette = dynamic(
  () =>
    import("@/components/shared/site-command-palette").then(
      (mod) => mod.SiteCommandPalette,
    ),
  { ssr: false },
);

const GITHUB_STARS_CACHE_KEY = "gh-stars-cache";
const GITHUB_STARS_TTL_MS = 10 * 60 * 1000;

function GitHubStarIcon() {
  return (
    <span aria-hidden="true" className="relative block size-[16.2px] shrink-0 perspective-near">
      <span className="relative block size-full transform-3d motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-safe:pointer-fine:group-hover:rotate-x-12 motion-safe:pointer-fine:group-hover:rotate-y-180 motion-safe:group-focus-visible:rotate-x-12 motion-safe:group-focus-visible:rotate-y-180">
        <span className="absolute inset-0 backface-hidden">
          <FaGithub className="block size-full" focusable="false" />
        </span>
        <span className="absolute inset-0 rotate-y-180 backface-hidden">
          <SiteSticker
            name="starfish"
            size={16.2}
            loading="lazy"
            style={{ display: "block" }}
          />
        </span>
      </span>
    </span>
  );
}

function GitHubNavLink() {
  const [starCount, setStarCount] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let idleId = 0;
    let timeoutId = 0;

    const startFetch = () => {
      try {
        const cachedRaw = sessionStorage.getItem(GITHUB_STARS_CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as { value?: string; ts?: number };
          if (
            typeof cached.value === "string" &&
            typeof cached.ts === "number" &&
            Date.now() - cached.ts < GITHUB_STARS_TTL_MS
          ) {
            setStarCount(cached.value);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
      try {
        const path = new URL(bannerClientConfig.openSourceUrl).pathname
          .split("/")
          .filter(Boolean);
        const [owner, repo] = path;
        if (!owner || !repo) return;

        fetch(`https://api.github.com/repos/${owner}/${repo}`, {
          signal: controller.signal,
        })
          .then((response) => (response.ok ? response.json() : null))
          .then((data: { stargazers_count?: number } | null) => {
            if (!data || typeof data.stargazers_count !== "number") return;
            const formatted = new Intl.NumberFormat("en", {
              notation: "compact",
              maximumFractionDigits: 1,
            }).format(data.stargazers_count);
            setStarCount(formatted);
            try {
              sessionStorage.setItem(
                GITHUB_STARS_CACHE_KEY,
                JSON.stringify({ value: formatted, ts: Date.now() }),
              );
            } catch {
              // ignore storage errors
            }
          })
          .catch(() => {
            // silently fail to keep UI stable
          });
      } catch {
        // silently fail if URL parsing fails
      }
    };

    const scheduleIdle = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(startFetch, { timeout: 2500 });
      } else {
        timeoutId = window.setTimeout(startFetch, 1200);
      }
    };

    if (document.readyState === "complete") {
      scheduleIdle();
    } else {
      window.addEventListener("load", scheduleIdle, { once: true });
    }

    return () => {
      controller.abort();
      window.removeEventListener("load", scheduleIdle);
      if (idleId && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={bannerClientConfig.openSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={navigationConfig.githubLabel}
          onClick={() => {
            trackEvent("github_repo_clicked", {
              repo_url: bannerClientConfig.openSourceUrl,
              star_count: starCount,
            });
          }}
          className={`group ${styles.githubLink} outline-none`}
        >
          <span className={styles.githubFace}>
            <GitHubStarIcon />
            {starCount !== null && starCount !== "0" && <span className="font-mono text-[10px]">{starCount}</span>}
          </span>
        </Link>
      </TooltipTrigger>
      <TooltipContent><p>{bannerClientConfig.openSourceTooltip}</p></TooltipContent>
    </Tooltip>
  );
}

export function HeaderActions() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMounted, setPaletteMounted] = useState(false);


  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteMounted(true);
        setPaletteOpen((prev) => !prev);
        return;
      }

    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  return (
    <>
      <div
        className={`${styles.headerReveal} no-js-visible pointer-events-auto flex shrink-0 items-center`}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={navigationConfig.search}
              onClick={() => {
                setPaletteMounted(true);
                setPaletteOpen(true);
              }}
              className={`${styles.utility} ${styles.searchUtility} cursor-pointer`}
            >
              <span className={styles.utilityFace}><Search className="size-[14.4px]" /></span>
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="flex items-center gap-1">{navigationConfig.search} <Kbd>Ctrl / ⌘</Kbd> <Kbd>K</Kbd></p>
          </TooltipContent>
        </Tooltip>
        <GitHubNavLink />
      </div>


      {paletteMounted && (
        <SiteCommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      )}
    </>
  );
}
