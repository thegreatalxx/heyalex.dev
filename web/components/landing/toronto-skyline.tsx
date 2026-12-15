import { SkylineLoader } from "./skyline-loader";
import { skylineConfig } from "@/config/skyline";
import styles from "./toronto-skyline.module.css";

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

/* The live Toronto ASCII skyline from heyalex.dev. All drawing happens in
   /public/sky.js; this markup only supplies the canvas and the element ids
   that script reads. It goes in as an HTML string so React never owns these
   nodes: SkylineLoader keeps them, with the running script, while you're on
   another page and puts them back when you return. Next does the routing:
   sky.js must not carry the old page's router (tests/sky.test.ts checks). */
const markup = `<div class="${styles.root}" data-skyline="">
<canvas id="sky" class="${styles.canvas}" aria-hidden="true"></canvas>
<a id="open" class="${styles.open}" aria-hidden="true" tabindex="-1"></a>
<div class="${styles.stage}">
<span id="when" class="${styles.when}">${escape(skylineConfig.place)}</span>
<div class="${styles.hero}">
<p class="${styles.big}">${escape(skylineConfig.name)}</p>
<p class="${styles.tag}">${escape(skylineConfig.tagline)}</p>
</div>
<a class="${styles.cue}" href="#intro">scroll <span aria-hidden="true">↓</span></a>
</div>
<div class="${styles.hooks}" aria-hidden="true">
<button id="pause" type="button"></button><span id="status"></span><span id="push"></span>
<div id="preview"><div id="styprev"></div><div id="wxprev"></div><div id="seaprev"></div><div id="stprev"></div><div id="evprev"></div></div>
<div id="hprev"></div><div id="hcap"></div><ul id="proj"></ul>
</div>
</div>`.replace(/\n/g, "");

export function TorontoSkyline() {
  return (
    <>
      <div data-skyline-slot="" dangerouslySetInnerHTML={{ __html: markup }} />
      <div className={styles.spacer} aria-hidden="true" />
      <SkylineLoader />
    </>
  );
}
