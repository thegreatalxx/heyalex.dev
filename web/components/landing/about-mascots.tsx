"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./about-mascots.module.css";

/* Pixel cats in the CN Tower logo's style: the same 4 by 4 Bayer dither, light
   from the top left and a one-pixel shadow to the bottom right. Each cat is a
   32 by 28 grid drawn at 2 units a pixel; rows below the ledge stay hidden, so
   the cats peek over the About heading. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const W = 32;
const H = 28;
const LEDGE = 21;

type Coat = "blue" | "ginger" | "tabby" | "tux";
type Mascot = { id: string; name: string; coat: Coat; stripes?: boolean; bib?: boolean; earTip?: number };

const MASCOTS: Mascot[] = [
  { id: "blue", name: "blue cat", coat: "blue" },
  { id: "ginger", name: "ginger cat", coat: "ginger", stripes: true },
  { id: "tabby", name: "grey tabby", coat: "tabby", stripes: true, earTip: 1 },
  { id: "tux", name: "tuxedo cat", coat: "tux", bib: true },
];

const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function inTriangle(x: number, y: number, a: number[], b: number[], c: number[]) {
  const s = (p: number[], q: number[], r: number[]) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([x, y], a, b), d2 = s([x, y], b, c), d3 = s([x, y], c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

function inCat(x: number, y: number, tip = 0) {
  return (
    inEllipse(x, y, 16, 14.5, 10.4, 8) ||
    inTriangle(x, y, [6.2, 11], [8.6 - tip, 1.6], [13.4, 8]) ||
    inTriangle(x, y, [25.8, 11], [23.4 + tip, 1.6], [18.6, 8]) ||
    (y >= 19 && y < H && Math.abs(x - 16) <= 9.5 + (y - 19) * 0.35)
  );
}

function catPaths(mascot: Mascot) {
  const runs = ["", "", "", ""];
  const paws = ["", "", "", ""];
  for (let y = 0; y < H; y++) {
    let shadeRun = -1, start = 0, len = 0, pawRow = false;
    const flush = () => {
      if (shadeRun >= 0 && len) (pawRow ? paws : runs)[shadeRun] += `M${start * 2} ${y * 2}h${len * 2}v2h-${len * 2}z`;
      shadeRun = -1; len = 0;
    };
    for (let x = 0; x < W; x++) {
      const px = x + 0.5, py = y + 0.5;
      const paw = y >= LEDGE - 2 && y < LEDGE + 2 && (inEllipse(px, py, 10, LEDGE + 0.5, 3.2, 1.9) || inEllipse(px, py, 22, LEDGE + 0.5, 3.2, 1.9));
      const front = y < LEDGE ? inCat(px, py, mascot.earTip) : false;
      const side = y < LEDGE ? inCat(px - 1, py - 1, mascot.earTip) : false;
      let shade = -1;
      if (paw) {
        shade = DITHER[(y % 4) * 4 + (x % 4)] > 7 ? 3 : 2;
      } else if (front) {
        const t = (DITHER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
        const light = 1 - ((x / W) * 0.6 + (y / H) * 0.4);
        shade = Math.min(3, Math.floor(0.3 + light * 2.4 + t));
        const inner = inTriangle(px, py, [8, 9.5], [9.2, 4], [12, 8.2]) || inTriangle(px, py, [24, 9.5], [22.8, 4], [20, 8.2]);
        if (inner) shade = Math.max(shade, 2);
        if (mascot.stripes && y < 10 && Math.abs(px - 16) < 4 && Math.round(px) % 3 === 1) shade = Math.min(shade, 0);
        if (mascot.stripes && Math.abs(px - 16) > 7 && y > 12 && y < 18 && y % 3 === 0) shade = Math.min(shade, 1);
        if (mascot.coat === "tux") shade = shade === 3 && t > 0.7 ? 2 : Math.min(shade, 1);
        if (mascot.bib && (inEllipse(px, py, 16, 19.5, 4.6, 5.2) || inEllipse(px, py, 16, 17.3, 3.2, 1.8))) shade = t > 0.2 ? 3 : 2;
      } else if (side) {
        shade = 0;
      }
      if (shade !== shadeRun || paw !== pawRow) { flush(); pawRow = paw; if (shade >= 0) { shadeRun = shade; start = x; len = 1; } }
      else if (shade >= 0) len++;
    }
    flush();
  }
  return { runs, paws };
}

const ART = new Map(MASCOTS.map((m) => [m.id, catPaths(m)]));
const SHADES = ["s0", "s1", "s2", "s3"] as const;

const SLOTS = [
  { side: "left", delay: "0.25s" },
  { side: "right", delay: "0.55s" },
] as const;

const SWAP_DELAY = 190;

function nextIndex(current: number, taken: number) {
  const next = (current + 1) % MASCOTS.length;
  return next === taken ? (next + 1) % MASCOTS.length : next;
}

function MascotArt({ mascot }: { mascot: Mascot }) {
  const { runs, paws } = ART.get(mascot.id)!;
  return (
    <svg
      viewBox="0 0 64 56"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
      className={styles.art}
      data-coat={mascot.coat}
    >
      <g className={styles.body}>
        {runs.map((d, i) => d && <path key={i} d={d} className={styles[SHADES[i]]} />)}
        <g className={styles.face}>
          {[22, 38].map((x) => (
            <g key={x} className={styles.blink}>
              <rect x={x} y="26" width="4" height="6" className={styles.eye} />
              <rect x={x + 2} y="26" width="2" height="2" className={styles.eyeGlint} />
            </g>
          ))}
          <rect x="30" y="34" width="4" height="2" className={styles.nose} />
        </g>
      </g>
      <g className={styles.hands}>
        {paws.map((d, i) => d && <path key={i} d={d} className={styles[SHADES[i]]} />)}
      </g>
    </svg>
  );
}

/** Two pixel cats peeking over the About heading. Click one to swap it. */
export function AboutMascots() {
  const [picked, setPicked] = useState<[number, number]>([0, 1]);
  const [ducking, setDucking] = useState<[boolean, boolean]>([false, false]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const timeouts = timers.current;
    return () => timeouts.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const target = buttons.current[0]?.parentElement;
    if (!finePointer.matches || reduced.matches || !target) return;

    let frame = 0;
    let listening = false;
    let pointer = { x: 0, y: 0 };
    const clamp = (value: number) => Math.max(-1, Math.min(1, value)).toFixed(3);

    const update = () => {
      frame = 0;
      for (const button of buttons.current) {
        if (!button) continue;
        const rect = button.getBoundingClientRect();
        const dx = (pointer.x - rect.left - rect.width / 2) / 260;
        const dy = (pointer.y - rect.top - rect.height / 2) / 180;
        button.style.setProperty("--look-x", clamp(dx));
        button.style.setProperty("--look-y", clamp(dy));
      }
    };

    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const stopListening = () => {
      if (!listening) return;
      listening = false;
      window.removeEventListener("pointermove", onMove);
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!listening) {
          listening = true;
          window.addEventListener("pointermove", onMove, { passive: true });
        }
      } else {
        stopListening();
      }
    });
    observer.observe(target);

    return () => {
      observer.disconnect();
      stopListening();
    };
  }, []);

  const setDuck = (slot: number, value: boolean) =>
    setDucking((current) =>
      slot ? [current[0], value] : [value, current[1]],
    );

  const swap = (slot: number) => {
    if (ducking[slot]) return;

    const next = () =>
      setPicked((current) => {
        const updated: [number, number] = [current[0], current[1]];
        updated[slot] = nextIndex(current[slot], current[slot ? 0 : 1]);
        return updated;
      });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      next();
      return;
    }

    setDuck(slot, true);
    timers.current.push(
      window.setTimeout(() => {
        next();
        setDuck(slot, false);
      }, SWAP_DELAY),
    );
  };

  return SLOTS.map((slot, index) => {
    const mascot = MASCOTS[picked[index]];
    const upcoming = MASCOTS[nextIndex(picked[index], picked[index ? 0 : 1])];

    return (
      <button
        key={slot.side}
        ref={(node) => {
          buttons.current[index] = node;
        }}
        type="button"
        className={styles.mascot}
        data-side={slot.side}
        data-ducking={ducking[index] || undefined}
        style={{ "--mascot-delay": slot.delay } as CSSProperties}
        aria-label={`Swap the ${mascot.name} mascot for the ${upcoming.name}`}
        onClick={() => swap(index)}
      >
        <MascotArt mascot={mascot} />
      </button>
    );
  });
}
