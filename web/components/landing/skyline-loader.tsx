"use client";

import { useEffect } from "react";

/* Loads /sky.js once the skyline markup is in the DOM. */
export function SkylineLoader() {
  useEffect(() => {
    if (document.querySelector("script[data-hx-sky]")) return;
    const s = document.createElement("script");
    s.src = "/sky.js";
    s.async = true;
    s.dataset.hxSky = "";
    document.body.appendChild(s);
  }, []);
  return null;
}
