import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const sky = readFileSync(new URL("../public/sky.js", import.meta.url), "utf8");

// public/sky.js is the skyline script from ../src/index.html. That page also
// carries its own router, which must stay out of here: it cancelled clicks on
// /work/ links and pushed the URL itself, so <Link> changed the address bar
// but the page stayed on home.
test("sky.js leaves routing and titles to Next", () => {
  assert.doesNotMatch(sky, /history\.(push|replace)State/);
  assert.doesNotMatch(sky, /a\[href\^="\/work\/"\]/);
  assert.doesNotMatch(sky, /document\.title\s*=/);
});

// components/landing/skyline-loader.tsx keeps one running skyline per tab and
// calls __hxSkyWake when its canvas is back on the page.
test("sky.js stops drawing while its canvas is off the page, and can be woken", () => {
  assert.match(sky, /function pt\(o\)\{if\(!ct\.isConnected\)\{window\.__hxSkyWake=/);
});
