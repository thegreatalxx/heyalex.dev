"use client";

import { useEffect, useState } from "react";
import { ashyConfig, ashyEmbedUrl, ashyProfileUrl } from "@/config/ashy";

/* ashy's live embed cards (see config/ashy.ts), plus the last.fm track from
   the main worker's /api/music, which stays hidden until it has a track. */

type Music = { now: boolean; track: string; artist: string; at: number | null } | null;

const ago = new Intl.RelativeTimeFormat("en-CA", { numeric: "auto" });

function since(ms: number) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 60) return ago.format(-m, "minute");
  if (m < 48 * 60) return ago.format(-Math.round(m / 60), "hour");
  return ago.format(-Math.round(m / 1440), "day");
}

/** One column per day, ROWS characters tall, using eighth blocks for the top cell. */
export function TokenBurn() {
  const [music, setMusic] = useState<Music>(null);

  useEffect(() => {
    let live = true;
    const loadMusic = () =>
      fetch("/api/music")
        .then((r) => (r.ok ? (r.json() as Promise<Music>) : null))
        .then((m) => live && setMusic(m && m.track ? m : null))
        .catch(() => {});
    loadMusic();
    const timer = window.setInterval(loadMusic, 60_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <section aria-labelledby="tokens-heading">
      <h2 id="tokens-heading" className="section-heading">
        {ashyConfig.title}
      </h2>
      <div className="space-y-3 border-b border-dashed px-6 py-4 font-mono text-sm">
        <p className="text-muted-foreground">
          {ashyConfig.intro}{" "}
          <a
            href={ashyProfileUrl}
            target="_blank"
            rel="noreferrer"
            className="text-foreground underline decoration-border underline-offset-4 hover:decoration-current"
          >
            Full profile on ashy
          </a>
        </p>
        {music ? (
          <p className="text-muted-foreground">
            <span aria-hidden="true">♪ </span>
            {music.now ? "now playing" : `last played${music.at ? ` ${since(music.at)}` : ""}`}
            {": "}
            <span className="text-foreground">{music.track}</span>
            {music.artist ? ` · ${music.artist}` : ""}
          </p>
        ) : null}
      </div>
      <ul className="grid gap-px bg-border/60 lg:grid-cols-2">
        {ashyConfig.cards.map((card) => (
          <li key={card.id} className="bg-background p-3 sm:p-4">
            <iframe
              src={ashyEmbedUrl(card)}
              title={`${card.label} (live, from ashy)`}
              loading="lazy"
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              className="block h-[540px] w-full border-0 [color-scheme:light] sm:h-[480px]"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
