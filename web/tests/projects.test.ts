import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { projectsConfig } from "@/config/projects";

const html = readFileSync(new URL("../../src/index.html", import.meta.url), "utf8");
const source = JSON.parse(
  /<script type="application\/json" id="projects-data">([\s\S]*?)<\/script>/.exec(html)![1],
) as { id: string; n: string; links: string[][] }[];

test("the Next site lists the same projects, in the same order, as src/index.html", () => {
  assert.deepEqual(
    projectsConfig.map((p) => p.id),
    source.map((p) => p.id),
    "run `node scripts/sync-heyalex-data.mjs` after editing src/index.html",
  );
  assert.deepEqual(projectsConfig.map((p) => p.title), source.map((p) => p.n));
});

test("Live links are never GitHub or a post on X", () => {
  for (const p of projectsConfig) {
    if (!p.liveUrl) continue;
    assert.doesNotMatch(p.liveUrl, /^https:\/\/(github\.com|x\.com|twitter\.com)\//, p.id);
  }
  const conduit = projectsConfig.find((p) => p.id === "conduit")!;
  assert.equal(conduit.liveUrl, undefined);
});
