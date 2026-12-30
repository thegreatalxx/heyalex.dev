// offline tests for what src/worker.js serves to agents: markdown negotiation (acceptmarkdown.com), the markdown
// 404, the about/contact/privacy pages, llms.txt's when-to-use guidance, and the mcp server with its
// server card and ai catalog. plain `node --test`, no install, no network; none of these routes touch kv or upstreams.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import { readFileSync } from "node:fs";

nodeModule.registerHooks({
  load(url, context, next) {
    const asText = /\.(html|svg)$/.test(url), asData = /\.png$/.test(url), asJson = /\.json$/.test(url), isWorker = url.endsWith("/src/worker.js");
    if (!asText && !asData && !asJson && !isWorker) return next(url, context);
    const file = new URL(url);
    const source = isWorker ? readFileSync(file, "utf8")
      : asJson ? "export default " + readFileSync(file, "utf8")
      : asText ? "export default " + JSON.stringify(readFileSync(file, "utf8"))
      : `export default new Uint8Array(${JSON.stringify([...readFileSync(file)])}).buffer`;
    return { format: "module", source, shortCircuit: true };
  },
});
globalThis.fetch = async u => { throw new Error("unexpected upstream " + u); };

const { default: worker } = await import("../src/worker.js");
const HTML = readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
const PROJECTS = JSON.parse(/<script type="application\/json" id="projects-data">([\s\S]*?)<\/script>/.exec(HTML)[1]);
const PAGES = JSON.parse(/<script type="application\/json" id="pages-data">([\s\S]*?)<\/script>/.exec(HTML)[1]);
const call = (path, init = {}) => worker.fetch(new Request("https://heyalex.dev" + path, init), {}, { waitUntil() {} });
const md = { accept: "text/markdown" };
const rpc = (body, headers = {}) => call("/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("home page: Accept: text/markdown gets markdown with Vary: Accept, html clients still get html", async () => {
  let res = await call("/", { headers: md });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /^text\/markdown/);
  assert.equal(res.headers.get("vary"), "Accept");
  const body = await res.text();
  assert.match(body, /^# Alexander Wondwossen\n/);
  assert.ok(body.length > 500);
  for (const accept of ["text/html", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "*/*", "", "text/html, text/markdown;q=0.5"]) {
    res = await call("/", { headers: accept ? { accept } : {} });
    assert.match(res.headers.get("content-type"), /^text\/html/, accept);
    assert.equal(res.headers.get("vary"), "Accept", accept);
    assert.match(await res.text(), /^<!doctype html>/i, accept);
  }
  for (const accept of ["text/markdown, text/html;q=0.9", "text/markdown;q=0.8, */*;q=0.1", "text/plain, text/markdown"]) {
    res = await call("/", { headers: { accept } });
    assert.match(res.headers.get("content-type"), /^text\/markdown/, accept);
  }
  res = await call("/", { method: "HEAD", headers: md });
  assert.match(res.headers.get("content-type"), /^text\/markdown/);
  assert.equal(await res.text(), "");
});

test("project, standalone and résumé pages have markdown twins", async () => {
  const p = PROJECTS[0];
  let body = await (await call(`/work/${p.id}`, { headers: md })).text();
  assert.ok(body.startsWith(`# ${p.n}\n`) && body.includes(p.what) && body.includes("https://heyalex.dev/llms.txt"));
  const g = PAGES[0];
  body = await (await call(`/${g.id}`, { headers: md })).text();
  assert.ok(body.startsWith(`# ${g.n}\n`) && g.sections.every(s => body.includes(s.p)));
  const res = await call("/resume", { headers: md });
  assert.match(res.headers.get("content-type"), /^text\/markdown/);
  assert.match(await res.text(), /^# Alexander Wondwossen\n[\s\S]*## Selected work/);
});

test("404: still a real 404, and Accept: text/markdown gets a markdown body with links to the site", async () => {
  const res = await call("/__ora-404-probe", { headers: md });
  assert.equal(res.status, 404);
  assert.match(res.headers.get("content-type"), /^text\/markdown/);
  assert.equal(res.headers.get("vary"), "Accept");
  assert.equal(res.headers.get("x-robots-tag"), "noindex");
  const body = await res.text();
  assert.ok(body.length >= 20);
  for (const link of ["https://heyalex.dev/llms.txt", "https://heyalex.dev/sitemap.xml"]) assert.ok(body.includes(`(${link})`), link);
  assert.doesNotMatch(body, /__ora/, "the requested path is never echoed back");
  const html = await call("/__ora-404-probe");
  assert.equal(html.status, 404);
  assert.match(html.headers.get("content-type"), /^text\/html/);
});

test("about, contact and privacy: real pages with at least 500 characters, in html and markdown", async () => {
  for (const id of ["about", "contact", "privacy"]) {
    const res = await call("/" + id);
    assert.equal(res.status, 200, id);
    const html = await res.text(), text = /<main>([\s\S]*)<\/main>/.exec(html)[1].replace(/<[^>]+>/g, "");
    assert.ok(text.length >= 500, `${id} has ${text.length} characters`);
    assert.ok(html.includes(`<link rel="canonical" href="https://heyalex.dev/${id}">`));
    assert.doesNotMatch(res.headers.get("content-security-policy"), /'unsafe-inline'[^;]*script|script-src[^;]*'unsafe-inline'/);
    const m = await call("/" + id, { headers: md });
    assert.match(m.headers.get("content-type"), /^text\/markdown/, id);
    const body = await m.text();
    assert.ok(body.length >= 500 && body.startsWith("# "), id);
    assert.doesNotMatch(body, /\]\(\//, `${id}: markdown links are absolute`);
  }
  assert.match(await (await call("/contact")).text(), /mailto:hi@heyalex\.dev/);
  const privacy = await (await call("/privacy")).text();
  for (const s of ["no cookies", "Cloudflare Web Analytics", "Google Fonts", "Open-Meteo", "hx:pause"]) assert.ok(privacy.includes(s), s);
  assert.doesNotMatch(await (await call("/about", { headers: md })).text(), /Grade|graduating/, "school stays out, like llms.txt");
  const sitemap = await (await call("/sitemap.xml")).text();
  for (const p of ["/about", "/contact", "/privacy", "/mcp"]) assert.ok(sitemap.includes(`<loc>https://heyalex.dev${p}</loc>`), p);
});

test("llms.txt: a when-to-use section that names the jobs and how to call the site", async () => {
  const body = await (await call("/llms.txt")).text();
  assert.match(body, /^# Alexander Wondwossen\n\n> /);
  const when = /## When to use this site\n\n([\s\S]*?)\n\n## /.exec(body)?.[1];
  assert.ok(when, "has the section");
  for (const link of ["/about", "/resume", "/mcp", "/contact"]) assert.ok(when.includes(`(https://heyalex.dev${link})`), link);
  assert.ok(when.split("\n").every(l => /^- \[[^\]]+\]\(https:\/\/[^)]+\): \S/.test(l)), "every line is an llmstxt.org link list item");
  assert.match(body, /get_profile, list_projects, get_project or get_resume/);
});

test("mcp: initialize, tools/list and tools/call over streamable http", async () => {
  let res = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "application/json");
  let j = await res.json();
  assert.equal(j.id, 1);
  assert.equal(j.result.protocolVersion, "2025-06-18", "echoes a supported version");
  assert.equal(j.result.serverInfo.name, "dev.heyalex/site");
  assert.ok(j.result.capabilities.tools);
  j = await (await rpc({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } })).json();
  assert.equal(j.result.protocolVersion, "2025-11-25", "answers an unknown version with its latest");

  res = await rpc({ jsonrpc: "2.0", method: "notifications/initialized" }, { "mcp-protocol-version": "2025-06-18" });
  assert.equal(res.status, 202);
  assert.equal(await res.text(), "");

  j = await (await rpc({ jsonrpc: "2.0", id: 3, method: "tools/list" }, { "mcp-protocol-version": "2025-06-18" })).json();
  const names = j.result.tools.map(t => t.name);
  assert.deepEqual(names, ["get_profile", "list_projects", "get_project", "get_resume", "send_message"]);
  for (const t of j.result.tools) {
    assert.equal(t.inputSchema.type, "object", t.name);
    assert.equal(t.annotations.readOnlyHint, t.name !== "send_message", t.name);
  }

  j = await (await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "list_projects", arguments: {} } })).json();
  assert.deepEqual(j.result.structuredContent.projects.map(p => p.id), PROJECTS.map(p => p.id));
  j = await (await rpc({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "get_project", arguments: { id: PROJECTS[0].id } } })).json();
  assert.ok(j.result.content[0].text.startsWith(`# ${PROJECTS[0].n}`));
  j = await (await rpc({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "get_project", arguments: { id: "nope" } } })).json();
  assert.equal(j.result.isError, true);
  for (const name of ["get_profile", "get_resume"]) {
    j = await (await rpc({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name } })).json();
    assert.ok(j.result.content[0].text.length > 500, name);
  }
});

test("mcp: errors, unsupported versions, sse GET and CORS", async () => {
  let j = await (await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "rm_rf" } })).json();
  assert.equal(j.error.code, -32602);
  j = await (await rpc({ jsonrpc: "2.0", id: 1, method: "resources/list" })).json();
  assert.equal(j.error.code, -32601);
  let res = await rpc("{not json");
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, -32700);
  res = await rpc([{ jsonrpc: "2.0", id: 1, method: "ping" }]);
  assert.equal(res.status, 400, "no json-rpc batches");
  res = await rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { "mcp-protocol-version": "1999-01-01" });
  assert.equal(res.status, 400);
  res = await rpc("x".repeat(70000));
  assert.equal(res.status, 413);
  assert.deepEqual((await (await rpc({ jsonrpc: "2.0", id: 9, method: "ping" })).json()).result, {});

  res = await call("/mcp", { headers: { accept: "text/event-stream" } });
  assert.equal(res.status, 405, "no sse stream on GET");
  res = await call("/mcp", { method: "OPTIONS" });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.match(res.headers.get("access-control-allow-headers"), /mcp-protocol-version/);
  assert.equal((await call("/mcp", { method: "DELETE" })).status, 405);

  res = await call("/mcp");
  assert.match(res.headers.get("content-type"), /^text\/html/, "people get the docs");
  assert.match(await res.text(), /<title>heyalex\.dev MCP server/);
  res = await call("/mcp", { headers: md });
  assert.match(res.headers.get("content-type"), /^text\/markdown/);
});

test("mcp send_message: one email to alex, validated, rate limited, capped, and honest about failures", async () => {
  const kv = new Map(), sent = [], realFetch = globalThis.fetch;
  let status = 200, allow = true;
  const env = { RESEND_KEY: "k", PING_LIMIT: { limit: async () => ({ success: allow }) }, STATUS: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
  const send = async (args, e = env) => (await (await worker.fetch(new Request("https://heyalex.dev/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "send_message", arguments: args } }) }), e, { waitUntil() {} })).json()).result;
  const realError = console.error;
  console.error = () => {};
  globalThis.fetch = async (u, init) => { sent.push({ u, init, body: JSON.parse(init.body) }); return new Response("{}", { status }); };
  try {
    let r = await send({ name: "Sam\r\nBcc: x@example.com", message: "hey, coffee?", reply_to: "sam@example.com" });
    assert.ok(!r.isError);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].u, "https://api.resend.com/emails");
    assert.deepEqual(sent[0].body.to, ["hi@heyalex.dev"]);
    assert.equal(sent[0].body.reply_to, "sam@example.com");
    assert.equal(sent[0].body.subject, "Ping from Sam Bcc: x@example.com", "no line breaks in the subject");
    assert.ok(sent[0].body.text.startsWith("hey, coffee?") && !("html" in sent[0].body));
    await send({ name: "Sam", message: "a" }); await send({ name: "Sam", message: "a" });
    assert.equal(sent[1].init.headers["idempotency-key"], sent[2].init.headers["idempotency-key"], "a retry is the same email");
    assert.notEqual(sent[0].init.headers["idempotency-key"], sent[1].init.headers["idempotency-key"]);

    sent.length = 0;
    for (const bad of [undefined, {}, { name: "Sam" }, { message: "hi" }, { name: " ", message: "hi" }, { name: "Sam", message: "x".repeat(4001) }, { name: "Sam", message: "hi", reply_to: "a@b.co, c@d.co" }, { name: "Sam", message: 5 }]) assert.equal((await send(bad)).isError, true, JSON.stringify(bad)?.slice(0, 60));
    allow = false;
    assert.equal((await send({ name: "Sam", message: "hi" })).isError, true, "rate limited");
    allow = true;
    const day = [...kv.keys()].find(k => k.startsWith("pings:"));
    assert.equal(kv.get(day), "3");
    kv.set(day, "40");
    assert.match((await send({ name: "Sam", message: "hi" })).content[0].text, /full for today/);
    assert.match((await send({ name: "Sam", message: "hi" }, {})).content[0].text, /hi@heyalex\.dev/, "no key: says to email");
    assert.equal(sent.length, 0, "none of those sent anything");

    kv.clear(); status = 500;
    assert.equal((await send({ name: "Sam", message: "hi" })).isError, true, "a failed send is never reported as sent");
    assert.equal(kv.size, 0);
  } finally { globalThis.fetch = realFetch; console.error = realError; }
});

test("mcp discovery: ai catalog at the well-known path points to a valid server card", async () => {
  let res = await call("/.well-known/ai-catalog.json");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "application/ai-catalog+json");
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const cat = await res.json();
  assert.equal(cat.specVersion, "1.0");
  assert.deepEqual(cat.entries, [{ identifier: "urn:air:heyalex.dev:mcp:site", type: "application/mcp-server-card+json", url: "https://heyalex.dev/mcp/server-card" }]);

  for (const path of ["/mcp/server-card", "/.well-known/mcp/server-card.json"]) {
    res = await call(path);
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get("content-type"), "application/mcp-server-card+json");
    assert.equal(res.headers.get("cache-control"), "public, max-age=3600");
    assert.equal(res.headers.get("access-control-expose-headers"), "ETag");
    const card = await res.json(), tag = res.headers.get("etag");
    assert.equal(card.$schema, "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json");
    assert.match(card.name, /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    assert.ok(card.description.length <= 100 && card.title.length <= 100 && card.version);
    assert.deepEqual(card.remotes, [{ type: "streamable-http", url: "https://heyalex.dev/mcp", supportedProtocolVersions: ["2025-11-25", "2025-06-18", "2025-03-26"] }]);
    const again = await call(path, { headers: { "if-none-match": tag } });
    assert.equal(again.status, 304, "honors If-None-Match");
  }
  // the card agrees with what the live server says about itself
  const card = await (await call("/mcp/server-card")).json();
  const init = (await (await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25" } })).json()).result.serverInfo;
  assert.equal(init.name, card.name);
  assert.equal(init.version, card.version);
});

test("WEB binding: browsers get the Next front end for /, /resume and /work/<id>; markdown and apis stay here", async () => {
  const seen = [];
  const WEB = { fetch: async r => { seen.push(new URL(r.url).pathname); return new Response("next", { headers: { "content-type": "text/html" } }); } };
  const callWeb = (path, init = {}) => worker.fetch(new Request("https://heyalex.dev" + path, init), { WEB }, { waitUntil() {} });
  for (const path of ["/", "/resume", "/resume/", `/work/${PROJECTS[0].id}`, "/_next/static/chunks/a.js", "/sky.js"]) {
    assert.equal(await (await callWeb(path)).text(), "next", path);
  }
  assert.deepEqual(seen, ["/", "/resume", "/resume/", `/work/${PROJECTS[0].id}`, "/_next/static/chunks/a.js", "/sky.js"]);
  seen.length = 0;
  assert.match(await (await callWeb("/", { headers: md })).text(), /^# Alexander Wondwossen\n/);
  assert.match(await (await callWeb("/llms.txt")).text(), /Alexander Wondwossen/);
  assert.match(await (await callWeb("/resume", { headers: md })).text(), /^# Alexander Wondwossen\n/);
  assert.equal((await callWeb("/nope", { headers: md })).status, 404);
  assert.deepEqual(seen, []);
  // a front end that doesn't have the résumé yet (mid-deploy) never turns it into a 404
  const older = { fetch: async () => new Response("no such page", { status: 404, headers: { "content-type": "text/html" } }) };
  const via = path => worker.fetch(new Request("https://heyalex.dev" + path), { WEB: older }, { waitUntil() {} });
  const fallback = await via("/resume");
  assert.equal(fallback.status, 200);
  assert.match(await fallback.text(), /<h1>Alexander Wondwossen<\/h1>/);
  assert.equal((await via("/work/nope")).status, 404);
  // without the binding nothing changes: the worker still renders the home page itself
  assert.match(await (await call("/")).text(), /^<!doctype html>/i);
});

// ---- content rules: no payments-business claim, kept's email line, the résumé's availability ----

const mcpText = async (name, args = {}) => (await (await rpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json()).result.content[0].text;

test("no payments business anywhere: pages, markdown, llms.txt, résumé and mcp", async () => {
  const bodies = [
    ...await Promise.all(["/", "/resume", "/business", "/about", "/work/pagecraft"].map(async p => (await call(p)).text())),
    ...await Promise.all(["/", "/resume", "/business", "/about", "/contact"].map(async p => (await call(p, { headers: md })).text())),
    await (await call("/llms.txt")).text(),
    await mcpText("get_profile"), await mcpText("get_resume"),
    ...await Promise.all(PROJECTS.map(p => mcpText("get_project", { id: p.id }))),
  ];
  for (const b of bodies) assert.doesNotMatch(b, /payments? business|selling payments|"Payments"|## Payments|<h2>Payments<\/h2>/i);
  const biz = PAGES.find(p => p.id === "business");
  assert.equal(biz.sections[0].h, "Pagecraft Studio", "Pagecraft Studio is the first business section");
  assert.doesNotMatch(JSON.stringify(biz), /payment/i);
  const resume = await (await call("/resume", { headers: md })).text();
  assert.ok(resume.indexOf("- Pagecraft Studio:") < resume.indexOf("- Financial literacy:"));
});

test("every project says why it was made, on its page, in its markdown and over mcp", async () => {
  for (const p of PROJECTS) {
    assert.ok(p.why, p.id);
    const html = await (await call("/work/" + p.id)).text();
    assert.ok(html.slice(html.indexOf('id="dbody"'), html.indexOf("</main>")).includes("<h2>Why I made it</h2>"), p.id);
    for (const text of [await (await call("/work/" + p.id, { headers: md })).text(), await mcpText("get_project", { id: p.id })])
      assert.ok(text.includes("## Why I made it") && text.includes(p.why), p.id);
  }
});

test("every project's philosophy shows on its page, in its markdown and over mcp", async () => {
  for (const p of PROJECTS) {
    assert.ok(p.philosophy?.length, p.id);
    const html = await (await call("/work/" + p.id)).text(), body = html.slice(html.indexOf('id="dbody"'), html.indexOf("</main>"));
    assert.ok(body.includes("<h2>Philosophy</h2>" + (p.philosophy.length > 1 ? "<ul><li>" : "<p>")), p.id);
    for (const text of [await (await call("/work/" + p.id, { headers: md })).text(), await mcpText("get_project", { id: p.id })])
      for (const line of p.philosophy) assert.ok(text.includes("## Philosophy") && text.includes(line), p.id);
  }
});

test("kept ends with an email line, a plain mailto with its subject", async () => {
  const href = "mailto:hi@heyalex.dev?subject=Kept%20for%20my%20business";
  const html = await (await call("/work/kept")).text();
  assert.ok(html.includes(`Want this for your business? <a href="${href}">Email me</a> and I'll tell you when it ships.`));
  assert.ok((await (await call("/work/kept", { headers: md })).text()).includes(`[Email me](${href})`));
  assert.doesNotMatch(html.slice(html.indexOf('id="dbody"')), /<form/);
});

test("résumé: looking for part-time work from summer 2027, with when and where on its own line", async () => {
  const html = await (await call("/resume")).text(), text = await (await call("/resume", { headers: md })).text();
  for (const b of [html, text]) {
    assert.ok(b.includes("Looking for a real part-time job from summer 2027"));
    assert.ok(b.includes("After school, weekends and summer. Toronto or remote."));
  }
});
