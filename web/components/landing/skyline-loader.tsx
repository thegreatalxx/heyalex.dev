"use client";

import { useLayoutEffect } from "react";

type SkyWindow = typeof self & { __hxFont?: string; __hxSkyWake?: (() => void) | null };

/* One live skyline per tab. sky.js holds on to the elements it found when it
   started, so on the way back to the home page the nodes it is drawing into
   go back in the slot instead of the script starting over: no blank canvas,
   no second copy of its timers. While its canvas is off the page, sky.js stops
   drawing and leaves __hxSkyWake to restart it. */
let live: Node[] | null = null;

export function SkylineLoader() {
  useLayoutEffect(() => {
    const slot = document.querySelector("[data-skyline-slot]");
    if (!slot) return;
    const w = self as SkyWindow;
    if (live) {
      slot.replaceChildren(...live);
      w.__hxSkyWake?.();
      return;
    }
    live = [...slot.childNodes];
    if (document.querySelector("script[data-hx-sky]")) return;
    /* The canvas measures its character grid from the font, so hand it the
       loaded mono family first (next/font renames families, so the literal
       name would miss). */
    const sky = document.getElementById("sky");
    const family = sky ? getComputedStyle(sky).fontFamily : "monospace";
    w.__hxFont = family;
    const start = () => {
      const s = document.createElement("script");
      s.src = "/sky.js";
      s.async = true;
      s.dataset.hxSky = "";
      document.body.appendChild(s);
    };
    document.fonts.load(`16px ${family}`).then(start, start);
  }, []);
  return null;
}
