"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Bodoni_Moda,
  Bricolage_Grotesque,
  DM_Serif_Display,
  Fraunces,
  Playfair_Display,
  Syne,
  Unbounded,
} from "next/font/google";
import { handwriting } from "@/lib/fonts";
import { isChristmasSeason } from "@/config/christmas";
import { cn } from "@/lib/utils";

/* The footer's giant word. Every few seconds it crossfades into another
   typeface. Every face is stacked in one fixed-size box and fitted to it, so a
   change never moves the page. Reduced motion keeps the first face. */

const bricolage = Bricolage_Grotesque({ weight: "700", subsets: ["latin"], display: "swap", preload: false });
const fraunces = Fraunces({ weight: "500", subsets: ["latin"], display: "swap", preload: false });
const syne = Syne({ weight: "700", subsets: ["latin"], display: "swap", preload: false });
const playfair = Playfair_Display({ weight: "500", style: "italic", subsets: ["latin"], display: "swap", preload: false });
const unbounded = Unbounded({ weight: "700", subsets: ["latin"], display: "swap", preload: false });
const bodoni = Bodoni_Moda({ weight: "600", style: "italic", subsets: ["latin"], display: "swap", preload: false });
const dmSerif = DM_Serif_Display({ weight: "400", subsets: ["latin"], display: "swap", preload: false });

/* Sans, serif and script take turns, so each change reads as a new face.
   The mono and the handwriting are the site's own fonts, already loaded. */
const FACES = [
  "font-sans font-semibold tracking-[-0.045em]",
  cn("font-serif italic tracking-[-0.02em]"),
  cn(unbounded.className, "tracking-[-0.06em]"),
  cn(bodoni.className, "tracking-[-0.03em]"),
  cn(bricolage.className, "tracking-[-0.05em]"),
  cn(handwriting.className, "tracking-[-0.01em]"),
  cn(fraunces.className, "tracking-[-0.03em]"),
  cn("font-mono font-medium tracking-[-0.06em]"),
  cn(syne.className, "tracking-[-0.04em]"),
  cn(dmSerif.className, "tracking-[-0.025em]"),
  cn(playfair.className, "tracking-[-0.02em]"),
  // Christmas only: red and green letters, second in line so it comes round soon.
  // Always rendered (the page is prerendered, so the season is known only in the
  // browser); the cycle skips it outside the season.
  cn(dmSerif.className, "tracking-[-0.025em]"),
];
const FESTIVE = FACES.length - 1;
const ORDER = [0, FESTIVE, ...FACES.keys()].filter((i, at, all) => all.indexOf(i) === at);
const FESTIVE_COLORS = ["#e03131", "#2f9e44"];

function FestiveText({ text }: { text: string }) {
  return [...text].map((letter, i) => (
    <span key={i} style={{ color: FESTIVE_COLORS[i % 2] }}>{letter}</span>
  ));
}

const HOLD_MS = 2800;
const BASE_PX = 100;
/** Share of the box the word may fill, across and down. */
const FILL_X = 0.96;
const FILL_Y = 0.95;

export function FooterWordmark({ text }: { text: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const measureRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [index, setIndex] = useState(0);
  const festive = useRef(false);
  useEffect(() => {
    festive.current = isChristmasSeason();
  }, []);
  const [sizes, setSizes] = useState<number[] | null>(null);

  // Fit every face to the box once, and again whenever the box or a font changes.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => {
      const w = box.clientWidth * FILL_X;
      const h = box.clientHeight * FILL_Y;
      setSizes(
        measureRefs.current.map((el) => {
          const r = el?.getBoundingClientRect();
          if (!r || !r.width || !r.height) return 0;
          return Math.min((BASE_PX * w) / r.width, (BASE_PX * h) / r.height);
        })
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    void document.fonts?.ready.then(fit);
    document.fonts?.addEventListener?.("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", fit);
    };
  }, [text]);

  // Cycle faces while it's on screen and the tab is visible.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    let timer = 0;
    const stop = () => window.clearInterval(timer);
    const start = () => {
      stop();
      if (!visible || document.hidden) return;
      timer = window.setInterval(() => {
        setIndex((i) => {
          let at = (ORDER.indexOf(i) + 1) % ORDER.length;
          if (ORDER[at] === FESTIVE && !festive.current) at = (at + 1) % ORDER.length;
          return ORDER[at];
        });
      }, HOLD_MS);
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

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="relative mx-auto aspect-[3/1] max-h-[240px] w-full select-none overflow-hidden sm:aspect-[3.3/1]"
    >
      {FACES.map((face, i) => (
        <div key={i} className="absolute inset-0 flex items-center justify-center">
          {/* measured at a fixed size; invisible */}
          <span
            ref={(el) => {
              measureRefs.current[i] = el;
            }}
            className={cn("invisible absolute whitespace-nowrap leading-none", face)}
            style={{ fontSize: BASE_PX }}
          >
            {text}
          </span>
          <span
            className={cn(
              "whitespace-nowrap leading-none text-foreground transition-[opacity,filter,transform] duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              face
            )}
            style={{
              fontSize: sizes?.[i] || undefined,
              opacity: sizes && i === index ? 1 : 0,
              filter: i === index ? "blur(0px)" : "blur(10px)",
              transform: i === index ? "scale(1)" : "scale(0.97)",
            }}
          >
            {i === FESTIVE ? <FestiveText text={text} /> : text}
          </span>
        </div>
      ))}
    </div>
  );
}
