"use client";

import { useEffect, useState } from "react";
import { heroConfig } from "@/config/hero";

/* "Currently: …" under the hero, from the main worker's /api/now. Set it with
   POST /api/now (see the README); it stays hidden until there's a line. */

type Now = { text: string; at: number | null } | null;

const ago = new Intl.RelativeTimeFormat("en-CA", { numeric: "auto" });

function since(ms: number) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 60) return ago.format(-minutes, "minute");
  if (minutes < 48 * 60) return ago.format(-Math.round(minutes / 60), "hour");
  return ago.format(-Math.round(minutes / 1440), "day");
}

export function NowLine() {
  const [now, setNow] = useState<Now>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/now")
      .then((r) => (r.ok ? (r.json() as Promise<Now>) : null))
      .then((v) => live && setNow(v && v.text ? v : null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  if (!now) return null;
  return (
    <p className="mt-2 max-w-[62ch] font-mono text-xs text-muted-foreground">
      <span className="text-foreground">{heroConfig.nowLabel}</span> {now.text}
      {now.at ? <span> · {since(now.at)}</span> : null}
    </p>
  );
}
