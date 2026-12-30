// Draws the résumé people download, one US Letter page, into
// public/alexander-wondwossen-resume.pdf. Runs before every `dev` and `build`
// from the same data as /resume, so it is never out of date and isn't committed.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { Document, Font, Link, Page, StyleSheet, Text, View, renderToFile } from "@react-pdf/renderer";

const root = fileURLToPath(new URL("..", import.meta.url));
const { projects, pages, resume: r } = JSON.parse(readFileSync(`${root}config/heyalex.generated.json`, "utf8"));
const site = "https://heyalex.dev";
const out = `${root}public/alexander-wondwossen-resume.pdf`;

Font.register({ family: "Geist", src: `${root}lib/fonts/Geist-Regular.ttf` });
Font.register({ family: "DM Sans", src: `${root}lib/fonts/DM-Sans-Semibold.ttf` });
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: { paddingVertical: 40, paddingHorizontal: 48, fontFamily: "Geist", fontSize: 9.25, lineHeight: 1.4, color: "#16171d" },
  name: { fontFamily: "DM Sans", fontSize: 25, lineHeight: 1.1 },
  role: { fontSize: 10.5, marginTop: 5, color: "#50525d" },
  contact: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, marginTop: 8 },
  link: { color: "#1d4fb8", textDecoration: "none" },
  intro: { marginTop: 12, paddingTop: 11, borderTop: "1pt solid #16171d" },
  strong: { fontFamily: "DM Sans" },
  dim: { color: "#50525d" },
  h2: { fontFamily: "DM Sans", fontSize: 11.5, marginTop: 13, marginBottom: 6, paddingBottom: 3, borderBottom: "0.5pt solid #c4c6ce" },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  item: { width: "47.5%", marginBottom: 7 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  title: { fontFamily: "DM Sans", fontSize: 10, color: "#16171d", textDecoration: "none" },
  pair: { flexDirection: "row", marginBottom: 3 },
  label: { width: 92, color: "#50525d" },
  value: { flex: 1 },
});

const text = (style, ...children) => h(Text, { style }, ...children);
const link = (style, src, label) => h(Link, { style, src: new URL(src, site).href }, label);
const pair = ([label, value]) => h(View, { style: s.pair, key: label }, text(s.label, label), text(s.value, value));
const section = (title, ...children) => h(View, null, h(Text, { style: s.h2, minPresenceAhead: 40 }, title), ...children);

const note = (p) => (p.status === "building" ? `. ${r.building}.` : p.built ? `. Built at the ${p.built}.` : "");
const work = r.work.map((id) => projects.find((p) => p.id === id)).filter(Boolean);
const ventures = pages.find((page) => page.id === "business")?.sections ?? [];
const edu = r.education;

const page = h(
  Page,
  { size: "LETTER", style: s.page },
  text(s.name, r.name),
  text(s.role, `${r.role} · ${r.place}`),
  h(View, { style: s.contact }, link(s.link, site, new URL(site).host), ...r.links.map(([, href, label]) => link(s.link, href, label))),
  h(View, { style: s.intro }, text(s.strong, `${r.looking}. ${r.availability}`), text({ marginTop: 3 }, r.summary)),
  section(
    "Selected work",
    h(
      View,
      { style: s.grid },
      ...work.map((p) =>
        h(
          View,
          { style: s.item, key: p.id, wrap: false },
          h(View, { style: s.row }, link(s.title, `/work/${p.id}`, p.n), text(s.dim, p.y)),
          text(null, p.d),
          text(s.dim, p.stack + note(p)),
        ),
      ),
    ),
  ),
  section("Skills", ...r.facts.map(pair)),
  section(
    "Education",
    h(View, { style: { ...s.row, marginBottom: 2 } }, text(s.title, [edu.level, edu.where].filter(Boolean).join(", ")), text(s.dim, edu.years)),
    ...edu.items.map(pair),
  ),
  section("Also running", ...ventures.map((v) => pair([v.h, v.p]))),
);

await renderToFile(h(Document, { title: `${r.name}, résumé`, author: r.name, language: "en-CA" }, page), out);

// a warning, not an error: a long résumé shouldn't stop the whole site from deploying
const count = readFileSync(out, "latin1").match(/\/Type \/Page\b/g)?.length;
if (count === 1) console.log("drew the résumé PDF");
else console.warn(`the résumé PDF is ${count} pages, not 1: shorten resume-data in src/index.html, or the spacing in scripts/build-resume-pdf.mjs`);
