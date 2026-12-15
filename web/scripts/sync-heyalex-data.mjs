// Copies the project, page and résumé data out of ../src/index.html (the one
// place it is written) into config/heyalex.generated.json, so the Next site
// and the worker's /resume, /llms.txt and /mcp never disagree.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(`${root}../src/index.html`, "utf8");

const read = (id) => {
  const m = html.match(
    new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`),
  );
  if (!m) throw new Error(`#${id} not found in src/index.html`);
  return JSON.parse(m[1]);
};

// The Cloudflare Web Analytics token from the page's beacon tag, so the Next
// pages count visits in the same dashboard as the rest of the site.
const beacon = html.match(/data-cf-beacon='([^']*)'/);

const data = {
  projects: read("projects-data"),
  pages: read("pages-data"),
  resume: read("resume-data"),
  analytics: { cfBeaconToken: beacon ? JSON.parse(beacon[1]).token ?? null : null },
};
writeFileSync(
  `${root}config/heyalex.generated.json`,
  `${JSON.stringify(data, null, 2)}\n`,
);
console.log(
  `synced ${data.projects.length} projects, ${data.pages.length} pages, analytics ${data.analytics.cfBeaconToken ? "on" : "off"}`,
);
