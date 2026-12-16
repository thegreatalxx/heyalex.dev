"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Major_Mono_Display, Press_Start_2P, Rubik_Mono_One } from "next/font/google";
import { VerseText, type VerseTextHandle } from "@/components/verse-text";
import { cn } from "@/lib/utils";

/* The footer's giant word. Every couple of seconds it reprints in another
   font with the same misprint glitch as the name in the hero. Reduced motion
   keeps the first font, printed. */

const pressStart = Press_Start_2P({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const rubikMono = Rubik_Mono_One({ weight: "400", subsets: ["latin"], display: "swap", preload: false });
const majorMono = Major_Mono_Display({ weight: "400", subsets: ["latin"], display: "swap", preload: false });

const FONTS = [
  "font-mono font-bold tracking-tight",
  "font-serif italic",
  pressStart.className,
  "font-sans font-bold tracking-tight",
  rubikMono.className,
  majorMono.className,
];

const HOLD_MS = 2000;
const BASE_PX = 100;

export function FooterWordmark({ text }: { text: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const verseRef = useRef<VerseTextHandle>(null);
  const [index, setIndex] = useState(0);
  const [fontSize, setFontSize] = useState<number | null>(null);

  // Size the word to the box's width in the current font.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const fit = () => {
      const natural = measure.getBoundingClientRect().width;
      if (natural > 0) setFontSize((BASE_PX * box.clientWidth * 0.96) / natural);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    observer.observe(measure);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [index]);

  // Cycle fonts while it's on screen and the tab is visible.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    let timer = 0;
    const stop = () => window.clearInterval(timer);
    const start = () => {
      stop();
      if (!visible || document.hidden) return;
      timer = window.setInterval(() => setIndex((i) => (i + 1) % FONTS.length), HOLD_MS);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    io.observe(box);
    document.addEventListener("visibilitychange", start);
    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  // Each new font prints in with the glitch.
  useEffect(() => {
    if (index > 0) verseRef.current?.replay();
  }, [index]);

  return (
    <div ref={boxRef} aria-hidden="true" className="relative w-full select-none overflow-visible">
      <span
        ref={measureRef}
        className={cn("pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap leading-none", FONTS[index])}
        style={{ fontSize: BASE_PX }}
      >
        {text}
      </span>
      <div
        className={cn("whitespace-nowrap leading-[0.9] text-foreground", FONTS[index])}
        style={{ fontSize: fontSize ?? undefined, visibility: fontSize ? undefined : "hidden" }}
      >
        <VerseText ref={verseRef} text={text} tone="dark" idle style={{ "--vt-ink": "var(--foreground)", "--vt-leading": "0.9" } as CSSProperties} />
      </div>
    </div>
  );
}
