import { SkylineLoader } from "./skyline-loader";
import { skylineConfig } from "@/config/skyline";
import styles from "./toronto-skyline.module.css";

/* The live Toronto ASCII skyline from heyalex.dev. All drawing happens in
   /public/sky.js; this component only supplies the canvas and the element
   ids that script reads from. */
export function TorontoSkyline() {
  return (
    <>
      <div className={styles.root} data-skyline="">
        <canvas id="sky" className={styles.canvas} aria-hidden="true" />
        <a id="open" className={styles.open} aria-hidden="true" tabIndex={-1} />
        <div className={styles.stage}>
          <span id="when" className={styles.when}>
            {skylineConfig.place}
          </span>
          <div className={styles.hero}>
            <p className={styles.big}>{skylineConfig.name}</p>
            <p className={styles.tag}>{skylineConfig.tagline}</p>
          </div>
          <a className={styles.cue} href="#projects">
            scroll <span aria-hidden="true">↓</span>
          </a>
        </div>
        <div className={styles.hooks} aria-hidden="true">
          <button id="pause" type="button" />
          <span id="status" />
          <span id="push" />
          <div id="preview">
            <div id="styprev" />
            <div id="wxprev" />
            <div id="seaprev" />
            <div id="stprev" />
            <div id="evprev" />
          </div>
          <div id="hprev" />
          <div id="hcap" />
          <ul id="proj" />
          <section id="detail">
            <a className="back" href="#" />
            <h2 id="dtitle" />
            <p id="dsub" />
            <div id="dprev" />
            <div id="dbody" />
          </section>
          <script id="pages-data" type="application/json">
            {"[]"}
          </script>
        </div>
      </div>
      <div className={styles.spacer} aria-hidden="true" />
      <SkylineLoader />
    </>
  );
}
