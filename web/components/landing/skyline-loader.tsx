"use client";

import { useEffect } from "react";

/* Loads /sky.js once the skyline markup is in the DOM. The canvas measures
   its character grid from the font, so hand it the loaded mono family first
   (next/font renames families, so the literal name would miss). */
export function SkylineLoader() {
  useEffect(() => {
    if (document.querySelector("script[data-hx-sky]")) return;
    const sky = document.getElementById("sky");
    const family = sky ? getComputedStyle(sky).fontFamily : "monospace";
    (self as typeof self & { __hxFont?: string }).__hxFont = family;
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
