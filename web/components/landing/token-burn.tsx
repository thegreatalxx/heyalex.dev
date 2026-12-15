"use client";

import { useEffect, useState } from "react";

/* Live coding-agent token totals from ashy (ashyftw.pages.dev), through the
   main worker's /api/ashy, plus the last.fm track from /api/music. Both are
   fetched in the browser; each part stays hidden until it has real data. */

type Ashy = {
  url: string;
  tokens: number;
  costUSD: number;
  activeDays: number;
  streak: number;
  longestStreak: number;
  models: number;
  tools: number;
  rank: number;
  of: number;
  updated: string | null;
  days: [string, number][];
};

type Music = { now: boolean; track: string; artist: string; at: number | null } | null;

const ROWS = 7;
const BLOCKS = " ▁▂▃▄▅▆▇█";

const compact = new Intl.NumberFormat("en-CA", { notation: "compact", maximumFractionDigits: 2 });
const money = new Intl.NumberFormat("en-CA", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dayFmt = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const ago = new Intl.RelativeTimeFormat("en-CA", { numeric: "auto" });

function since(ms: number) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 60) return ago.format(-m, "minute");
  if (m < 48 * 60) return ago.format(-Math.round(m / 60), "hour");
  return ago.format(-Math.round(m / 1440), "day");
}

/** One column per day, ROWS characters tall, using eighth blocks for the top cell. */
function chartRows(days: [string, number][]) {
  const peak = Math.max(1, ...days.map(([, t]) => t));
  const heights = days.map(([, t]) => (t / peak) * ROWS * 8);
  return Array.from({ length: ROWS }, (_, r) => {
    const floor = (ROWS - 1 - r) * 8;
    return heights
      .map((h) => {
        const fill = Math.max(0, Math.min(8, Math.round(h - floor)));
        return (BLOCKS[fill] ?? " ").repeat(3);
      })
      .join("");
  });
}

export function TokenBurn() {
  const [data, setData] = useState<Ashy | null>(null);
  const [music, setMusic] = useState<Music>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const get = <T,>(path: string) =>
      fetch(path, { signal: controller.signal })
        .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
        .catch(() => null);
    get<Ashy>("/api/ashy").then((d) => (d && Array.isArray(d.days) ? setData(d) : setFailed(true)));
    const loadMusic = () => get<Music>("/api/music").then((m) => setMusic(m && m.track ? m : null));
    loadMusic();
    const timer = window.setInterval(loadMusic, 60_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  const rows = data ? chartRows(data.days) : [];
  const peak = data?.days.reduce((a, b) => (b[1] > a[1] ? b : a), data.days[0]);
  const total30 = data?.days.reduce((sum, [, t]) => sum + t, 0) ?? 0;

  return (
    <section aria-labelledby="tokens-heading" className="no-js-visible border-t border-dashed pt-6">
      <h2 id="tokens-heading" className="section-heading">
        Tokens burned
      </h2>
      <div className="space-y-5 px-6 pt-4 pb-2 font-mono text-sm">
        {data ? (
          <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
              {[
                ["all time", `${compact.format(data.tokens)}`],
                ["est. spend", money.format(data.costUSD)],
                ["streak", `${data.streak}d`],
                ["rank", `${data.rank}/${data.of}`],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-lg text-foreground tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <figure className="space-y-2">
              <pre
                role="img"
                aria-label={`Daily tokens over the last 30 days: ${compact.format(total30)} in total, peak ${compact.format(peak?.[1] ?? 0)} on ${peak ? dayFmt.format(new Date(peak[0])) : ""}.`}
                className="overflow-x-auto text-[11px] leading-none text-foreground/80"
              >
                {rows.join("\n")}
              </pre>
              <figcaption className="flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
                <span>
                  {dayFmt.format(new Date(data.days[0][0]))} → {dayFmt.format(new Date(data.days.at(-1)![0]))}
                  {" · "}
                  {compact.format(total30)} in 30 days
                </span>
                <a
                  href={data.url}
                  className="underline decoration-border underline-offset-4 hover:text-foreground"
                >
                  via ashy
                </a>
              </figcaption>
            </figure>
          </>
        ) : (
          <p className="text-muted-foreground">{failed ? "token stats are unavailable right now." : "loading token stats…"}</p>
        )}
        {music ? (
          <p className="border-t border-dashed pt-4 text-muted-foreground">
            <span aria-hidden="true">♪ </span>
            {music.now ? "now playing" : `last played${music.at ? ` ${since(music.at)}` : ""}`}
            {": "}
            <span className="text-foreground">{music.track}</span>
            {music.artist ? ` · ${music.artist}` : ""}
          </p>
        ) : null}
      </div>
    </section>
  );
}
