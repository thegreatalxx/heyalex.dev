import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { projectsConfig } from "@/config/projects";

const html = readFileSync(new URL("../../src/index.html", import.meta.url), "utf8");
const source = JSON.parse(
  /<script type="application\/json" id="projects-data">([\s\S]*?)<\/script>/.exec(html)![1],
) as { id: string; n: string; art: string; links: string[][] }[];

test("the Next site lists the same projects, in the same order, as src/index.html", () => {
  assert.deepEqual(
    projectsConfig.map((p) => p.id),
    source.map((p) => p.id),
    "run `node scripts/sync-heyalex-data.mjs` after editing src/index.html",
  );
  assert.deepEqual(projectsConfig.map((p) => p.title), source.map((p) => p.n));
});

test("every project has a scene for its preview in src/index.html", () => {
  const scenes = html.slice(html.indexOf("const g={"));
  for (const p of source) assert.match(scenes, new RegExp(`[{,]${p.art}\\(t,c\\)\\{`), p.id);
});

test("every project has a picture that's described, and a card for shared links", () => {
  const file = (path: string) => existsSync(new URL(`../public${path}`, import.meta.url));
  for (const p of projectsConfig) {
    assert.ok(p.image && file(p.image), `${p.id}: public/images/projects/${p.id}.webp`);
    assert.ok(p.imageAlt, `${p.id}: a description in config/project-media.ts`);
    assert.ok(file(`/images/og/${p.id}.png`), `${p.id}: run \`npm run projects:og\``);
  }
  assert.ok(file("/images/og/resume.png"));
});

test("featured projects and build stories point at real projects", async () => {
  const { featuredConfig } = await import("@/config/featured");
  const { storiesConfig } = await import("@/config/stories");
  const ids = new Set(projectsConfig.map((p) => p.id));
  for (const id of [...featuredConfig.projects.map((p) => p.id), ...storiesConfig.stories.map((s) => s.projectId)])
    assert.ok(ids.has(id), id);
  assert.equal(new Set(storiesConfig.stories.map((s) => s.id)).size, storiesConfig.stories.length);
});

test("every project's own page says why it was made, and its philosophy", () => {
  for (const p of projectsConfig)
    for (const h of [/^## Why I made it$/m, /^## Philosophy$/m]) assert.match(p.content ?? "", h, p.id);
});

test("clicking a project on the home page opens its own page, not its live site", () => {
  const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const list = home.slice(home.indexOf("const explorerProjects"), home.indexOf("}));"));
  assert.match(list, /href: `\/work\/\$\{project\.id\}`/);
  assert.doesNotMatch(list, /project\.liveUrl/);
});

test("links to another project's page point at a real one", () => {
  const ids = new Set(projectsConfig.map((p) => p.id));
  const inner = projectsConfig.flatMap((p) => p.links.filter((l) => l.url.startsWith("/")));
  assert.equal(inner.length, 5);
  for (const l of inner) assert.ok(ids.has(l.url.replace("/work/", "")), l.url);
});

test("only Kept is still being built", () => {
  assert.deepEqual(projectsConfig.filter((p) => p.status !== "shipped").map((p) => [p.id, p.status]), [["kept", "building"]]);
});

test("Live links are never GitHub or a post on X", () => {
  for (const p of projectsConfig) {
    if (!p.liveUrl) continue;
    assert.doesNotMatch(p.liveUrl, /^https:\/\/(github\.com|x\.com|twitter\.com)\//, p.id);
  }
  const conduit = projectsConfig.find((p) => p.id === "conduit")!;
  assert.equal(conduit.liveUrl, undefined);
});

test("every link shows on its project, with its own label", () => {
  for (const p of projectsConfig) {
    const src = source.find((s) => s.id === p.id)!;
    assert.deepEqual(
      p.links.map((l) => [l.label, l.url]),
      src.links,
      p.id,
    );
  }
  const mono = projectsConfig.find((p) => p.id === "mono")!;
  assert.deepEqual(
    mono.links.filter((l) => l.kind === "github").map((l) => l.label),
    ["Mono for iOS on GitHub", "Mono for macOS on GitHub"],
  );
  const conduit = projectsConfig.find((p) => p.id === "conduit")!;
  assert.deepEqual(conduit.links.map((l) => l.kind), ["social"]);
});

test("structured data: each project's schema.org type is set explicitly", async () => {
  const { buildProjectJsonLd } = await import("@/lib/project-json-ld");
  const entity = (id: string) => {
    const graph = buildProjectJsonLd(projectsConfig.find((p) => p.id === id)!)["@graph"];
    const page = graph.find((n) => n["@type"] === "WebPage") as { about: { "@id": string } };
    const main = graph[1] as Record<string, unknown>;
    assert.equal(page.about["@id"], main["@id"], `${id}: the page is about its main entity`);
    return main;
  };
  const pick = (e: Record<string, unknown>) => [e["@type"], e.applicationCategory, e.operatingSystem];

  assert.deepEqual(pick(entity("kept")), ["SoftwareApplication", "BusinessApplication", "macOS"]);
  assert.deepEqual(pick(entity("mono")), ["SoftwareApplication", "UtilitiesApplication", "iPadOS, macOS"]);
  for (const id of ["architect", "aether-weather", "exif-dashboard"]) {
    const e = entity(id);
    assert.equal(e["@type"], "WebApplication", id);
    assert.equal(e.operatingSystem, "Web", id);
    assert.match(String(e["@id"]), /#software$/, id);
  }

  const conduit = entity("conduit");
  assert.equal(conduit["@type"], "CreativeWork");
  assert.ok(!("operatingSystem" in conduit) && !("applicationCategory" in conduit));
  assert.match(String(conduit["@id"]), /#work$/);

  const pagecraft = entity("pagecraft");
  assert.equal(pagecraft["@type"], "Service");
  assert.match(String(pagecraft["@id"]), /#service$/);
  assert.deepEqual(pagecraft.provider, { "@id": "https://heyalex.dev/#person" });
  assert.ok(!("operatingSystem" in pagecraft) && !("applicationCategory" in pagecraft));

  const company = entity("no-context");
  assert.equal(company["@type"], "Organization");
  assert.match(String(company["@id"]), /#organization$/);
  assert.deepEqual(company.founder, { "@id": "https://heyalex.dev/#person" });
  assert.equal(company.url, "https://heyalex.dev/work/no-context");
  assert.deepEqual(company.sameAs, ["https://github.com/nocontextfound"]);
  assert.ok(!("author" in company) && !("datePublished" in company));
  for (const id of ["429", "507", "410", "406"]) {
    assert.deepEqual([entity(id)["@type"], entity(id).operatingSystem], ["SoftwareApplication", "macOS"], id);
    assert.equal(entity(id).url, `https://${id}.heyalex.dev`, id);
  }

  // repos are SoftwareSourceCode pointing at the app; the app itself has no codeRepository
  const graph = (id: string) => buildProjectJsonLd(projectsConfig.find((p) => p.id === id)!)["@graph"] as Record<string, unknown>[];
  for (const p of projectsConfig) {
    assert.ok(!("codeRepository" in entity(p.id)), p.id);
    const sources = graph(p.id).filter((n) => n["@type"] === "SoftwareSourceCode");
    for (const s of sources) assert.deepEqual(s.targetProduct, { "@id": entity(p.id)["@id"] }, p.id);
  }
  const mono = graph("mono").filter((n) => n["@type"] === "SoftwareSourceCode");
  assert.equal(mono.length, 2);
  assert.equal(new Set(mono.map((n) => n["@id"])).size, 2);
});

test("kept ends with a plain mailto, subject set", () => {
  const kept = projectsConfig.find((p) => p.id === "kept")!;
  assert.equal(kept.ask?.href, "mailto:hi@heyalex.dev?subject=Kept%20for%20my%20business");
  assert.ok(kept.ask!.text.includes(kept.ask!.linkText));
});

test("christmas: Nov 15 to Dec 26 in Toronto, the same days as the skyline", async () => {
  const { isChristmasSeason } = await import("@/config/christmas");
  // noon UTC is morning in Toronto, so these are the Toronto dates
  const on = (iso: string) => isChristmasSeason(new Date(`${iso}T17:00:00Z`));
  assert.equal(on("2026-11-14"), false);
  assert.equal(on("2026-11-15"), true);
  assert.equal(on("2026-12-25"), true);
  assert.equal(on("2026-12-26"), true);
  assert.equal(on("2026-12-27"), false);
  assert.equal(on("2027-01-03"), false);
  // 11pm on Dec 26 in Toronto is already Dec 27 in UTC, and still Christmas here
  assert.equal(isChristmasSeason(new Date("2026-12-27T04:00:00Z")), true);
});

test("the résumé page lists every project and link that resume-data names, in order", async () => {
  const { resumeConfig } = await import("@/config/resume");
  const resume = JSON.parse(/<script type="application\/json" id="resume-data">([\s\S]*?)<\/script>/.exec(html)![1]);
  assert.deepEqual(resumeConfig.work.map((w) => w.project.id), resume.work);
  assert.deepEqual(resumeConfig.links.map((l) => l.href), resume.links.map((l: string[]) => l[1]));
  assert.deepEqual(resumeConfig.work.filter((w) => w.note === resume.building).map((w) => w.project.id), ["kept"]);
  assert.equal(resumeConfig.email, "mailto:hi@heyalex.dev");
});
