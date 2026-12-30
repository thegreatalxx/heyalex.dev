// heyalex.dev: one worker serves the page, the live status api, and the link-preview media.
import HTML from "./index.html";
import FAST from "./fast.json";
import FAVICON_SVG from "./icons/favicon.svg";
import FAVICON_32 from "./icons/favicon-32.png";
import TOUCH_ICON from "./icons/apple-touch-icon.png";

// every inline script on a page is allowed by its hash, so editing index.html never needs a manual csp update.
// a script counts when it has no src and runs as javascript: json data blocks never run, so need no hash.
async function scriptHashes(html) {
  const runs = ([, attrs]) => !/(?:^|\s)src\s*=/i.test(attrs)
    && /^(?:|text\/javascript|application\/javascript|module)$/i.test(/(?:^|\s)type\s*=\s*["']?([^"'\s>]*)/i.exec(attrs)?.[1] ?? "");
  return Promise.all([...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(runs).map(async ([, , script]) => {
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script));
    return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(d)))}'`;
  }));
}
async function cspFor(html) {
  const hashes = await scriptHashes(html);
  return [
    "default-src 'none'",
    `script-src ${hashes.join(" ")} https://static.cloudflareinsights.com`,
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self' https://api.open-meteo.com https://cloudflareinsights.com",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}
let CSP_PROMISE, OG_CSP_PROMISE;
const csp = () => (CSP_PROMISE ||= cspFor(HTML));
const ogCsp = () => (OG_CSP_PROMISE ||= cspFor(OG_HTML));

const SEC = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "cross-origin-opener-policy": "same-origin",
};

// the Next front end (web/), when the WEB service binding is set. its pages are prerendered, so their inline
// scripts are fixed per build: hash them here like this worker's own pages (a static Next page can't carry a
// nonce, so Next sends 'unsafe-inline'), and give everything it serves the security headers the rest of the site has.
const WEB_CSP = new Map(); // "path etag" -> policy, so each page is hashed once per isolate
async function fromWeb(req, env, page) {
  const head = req.method === "HEAD";
  // a HEAD is answered from a GET, so its headers (the csp above all) match the GET's exactly
  const res = await env.WEB.fetch(head ? new Request(req, { method: "GET" }) : req);
  const h = new Headers(res.headers), status = res.status, html = /^text\/html/i.test(h.get("content-type") || "");
  h.delete("x-powered-by");
  for (const [k, v] of Object.entries(SEC)) h.set(k, v);
  // pages and 404s have a markdown twin for agents (see prefersMarkdown), so caches must key on Accept
  if (page || html) h.append("vary", "Accept");
  // a 304 refreshes the headers a browser stored with the page, so it must not carry Next's policy back
  if (status === 304) h.delete("content-security-policy");
  const policy = h.get("content-security-policy");
  const reply = body => new Response(head || status === 204 || status === 304 ? null : body, { status, statusText: res.statusText, headers: h });
  if (!html || !policy) {
    if (head) await res.body?.cancel();
    return reply(res.body);
  }
  const bytes = await res.arrayBuffer(), tag = h.get("etag"), key = `${new URL(req.url).pathname} ${tag}`;
  let strict = tag && WEB_CSP.get(key);
  if (!strict) {
    const hashes = await scriptHashes(new TextDecoder().decode(bytes));
    strict = policy.split(";").map(d => /^\s*script-src\b/i.test(d) ? [d.replace(/\s+'unsafe-inline'/g, ""), ...hashes].join(" ") : d).join(";");
    if (tag) {
      if (WEB_CSP.size >= 100) WEB_CSP.clear();
      WEB_CSP.set(key, strict);
    }
  }
  h.set("content-security-policy", strict);
  return reply(bytes);
}

const UA = { "user-agent": "heyalex.dev (+https://heyalex.dev)" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" } });

async function same(a, b) {
  const e = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", e.encode(a)), crypto.subtle.digest("SHA-256", e.encode(b))]);
  return crypto.subtle.timingSafeEqual(x, y);
}
const authed = async (req, env) => !!env.STATUS_TOKEN && same(req.headers.get("authorization") || "", "Bearer " + env.STATUS_TOKEN);
// media uploads also accept a short-lived token written straight into kv (key "uploadtoken", ttl ≤ 1h),
// so a scheduled re-record never needs the long-lived STATUS_TOKEN
const authedUpload = async (req, env) => {
  if (await authed(req, env)) return true;
  const t = await env.STATUS.get("uploadtoken");
  return !!t && t.length >= 32 && same(req.headers.get("authorization") || "", "Bearer " + t);
};

// upstreams are refreshed about once per ttl per edge location, however much traffic the site gets:
// a fresh value comes straight from the cache, a stale one is served while one background refresh runs,
// and requests that miss at the same time share a single in-flight upstream call instead of each making one.
// stale values are kept for one extra ttl, so steady traffic never falls back to a cold miss.
const inflight = new Map();
async function cached(ctx, key, ttl, fn) {
  const cache = caches.default, req = new Request("https://cache.heyalex.dev/v2/" + key);
  const hit = await cache.match(req);
  if (hit) {
    const { v, exp } = await hit.json();
    if (Date.now() >= exp) ctx.waitUntil(refresh(ctx, cache, req, key, ttl, fn));
    return v;
  }
  return refresh(ctx, cache, req, key, ttl, fn);
}
function refresh(ctx, cache, req, key, ttl, fn) {
  let p = inflight.get(key);
  if (!p) {
    p = (async () => { try { return await fn(); } catch (e) { return null; } })();
    inflight.set(key, p);
    // keep the entry until the new value is stored, so nothing slips in between the fetch and the put
    ctx.waitUntil(p.then(v => {
      const fresh = v === null ? Math.min(ttl, 60) : ttl;
      return cache.put(req, new Response(JSON.stringify({ v, exp: Date.now() + fresh * 1000 }), { headers: { "cache-control": `max-age=${fresh + ttl}` } }));
    }).catch(() => {}).finally(() => inflight.delete(key)));
  }
  return p;
}
// writes a known-new value into this location's cache, so whoever just changed it sees it at once
// (other locations catch up within their ttl)
function prime(ctx, key, ttl, v) {
  const req = new Request("https://cache.heyalex.dev/v2/" + key);
  ctx.waitUntil(caches.default.put(req, new Response(JSON.stringify({ v, exp: Date.now() + ttl * 1000 }), { headers: { "cache-control": `max-age=${2 * ttl}` } })).catch(() => {}));
}
// a slow upstream must not hold requests (or the shared refresh) open
const UPSTREAM_TIMEOUT = 5000;

async function lastfm(env) {
  const q = new URLSearchParams({ method: "user.getrecenttracks", user: env.LASTFM_USER, api_key: env.LASTFM_KEY, format: "json", limit: "1" });
  const r = await fetch("https://ws.audioscrobbler.com/2.0/?" + q, { headers: UA, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT) });
  if (!r.ok) return null;
  const t = (await r.json())?.recenttracks?.track?.[0];
  if (!t || t["@attr"]?.nowplaying !== "true") return null;
  return { kind: "music", track: String(t.name).slice(0, 120), artist: String(t.artist?.["#text"] ?? "").slice(0, 120) };
}

// last.fm: the current track, or the last one played (the page labels which)
async function lastTrack(env) {
  if (!env.LASTFM_KEY) return null;
  const q = new URLSearchParams({ method: "user.getrecenttracks", user: env.LASTFM_USER, api_key: env.LASTFM_KEY, format: "json", limit: "1" });
  const r = await fetch("https://ws.audioscrobbler.com/2.0/?" + q, { headers: UA, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT) });
  if (!r.ok) return null;
  const t = (await r.json())?.recenttracks?.track?.[0];
  if (!t) return null;
  const now = t["@attr"]?.nowplaying === "true";
  return { now, track: String(t.name).slice(0, 120), artist: String(t.artist?.["#text"] ?? "").slice(0, 120), at: now ? Date.now() : Number(t.date?.uts) * 1000 || null };
}

async function lastPush(env) {
  const r = await fetch(`https://api.github.com/users/${env.GH_USER}/events/public?per_page=30`, { headers: { ...UA, accept: "application/vnd.github+json", ...(env.GH_TOKEN ? { authorization: "Bearer " + env.GH_TOKEN } : {}) }, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT) });
  if (!r.ok) return null;
  const e = (await r.json()).find(x => x.type === "PushEvent");
  return e ? { repo: e.repo.name.split("/")[1], at: Date.parse(e.created_at) } : null;
}

// ---- the waterfront's live data: game nights, cn tower lights, island flights, snow and harbour ice ----

const TZ = "America/Toronto";
const torontoDate = ms => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(ms));
// utc ms for a toronto wall-clock time: read a utc guess back in toronto and shift by the difference
function torontoMs(date, hh = 0, mm = 0) {
  const guess = Date.parse(`${date}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(guess)).map(x => [x.type, x.value]));
  return 2 * guess - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
}
const upstream = async (url, headers = UA) => {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT) });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return r;
};
const getJSON = async (url, headers) => (await upstream(url, headers)).json();
const getText = async url => (await upstream(url)).text();
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ndash: "–", mdash: "—" };
const decode = s => String(s).replace(/<[^>]+>/g, "")
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] !== "#" ? ENT[e.toLowerCase()] ?? m : String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)))
  .replace(/\s+/g, " ").trim();

// tonight's leafs, raptors and jays games: when, home or away, live state, and the result once it's final.
// a game night runs until 4 am so a late final still counts. the jays' roof comes from mlb's game weather
// ("Roof Closed") once it's posted; until then the page guesses from the weather.
async function games(now = Date.now()) {
  const day = torontoDate(now - 4 * 3600e3), out = [];
  const [nhl, nba, mlb] = await Promise.allSettled([
    getJSON(`https://api-web.nhle.com/v1/club-schedule/TOR/week/${day}`),
    getJSON("https://cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json"),
    getJSON(`https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=141&date=${day}&hydrate=weather`),
  ]);
  const result = (state, us, them) => state === "final" && us != null && them != null ? us > them : null;
  if (nhl.status === "fulfilled") for (const g of nhl.value?.games || []) {
    if (g.gameDate !== day || (g.gameScheduleState && g.gameScheduleState !== "OK")) continue;
    const home = g.homeTeam?.abbrev === "TOR", state = /^(FINAL|OFF)$/.test(g.gameState) ? "final" : /^(LIVE|CRIT)$/.test(g.gameState) ? "live" : "pre";
    const [us, them] = home ? [g.homeTeam?.score, g.awayTeam?.score] : [g.awayTeam?.score, g.homeTeam?.score];
    out.push({ team: "leafs", home, start: Date.parse(g.startTimeUTC) || null, state, won: result(state, us, them) });
  }
  const sb = nba.status === "fulfilled" ? nba.value?.scoreboard : null;
  if (sb?.gameDate === day) for (const g of sb.games || []) {
    const home = g.homeTeam?.teamTricode === "TOR";
    if ((!home && g.awayTeam?.teamTricode !== "TOR") || /ppd|postp|cancel/i.test(g.gameStatusText || "")) continue;
    const state = g.gameStatus === 3 ? "final" : g.gameStatus === 2 ? "live" : "pre";
    const [us, them] = home ? [g.homeTeam?.score, g.awayTeam?.score] : [g.awayTeam?.score, g.homeTeam?.score];
    out.push({ team: "raptors", home, start: Date.parse(g.gameTimeUTC) || null, state, won: result(state, us, them) });
  }
  if (mlb.status === "fulfilled") for (const d of mlb.value?.dates || []) for (const g of d.games || []) {
    if (/postponed|cancel|suspended/i.test(g.status?.detailedState || "")) continue;
    const home = g.teams?.home?.team?.id === 141, ab = g.status?.abstractGameState;
    const state = ab === "Final" ? "final" : ab === "Live" ? "live" : "pre", cond = String(g.weather?.condition || "");
    out.push({ team: "jays", home, start: Date.parse(g.gameDate) || null, state,
      won: state === "final" ? !!(home ? g.teams.home : g.teams.away)?.isWinner : null,
      roof: home && cond ? (/roof closed|dome/i.test(cond) ? "closed" : "open") : null });
  }
  // `game` keeps the old shape for pages cached before /api/sky existed
  const first = out.find(g => g.team !== "jays");
  return { game: first ? first.team : null, games: out };
}

// the cn tower's lighting schedule page lists previous, tonight's and upcoming lightings. items carry the
// night they belong to ("11-25"); the page shows tonight's (a night lasts until 6 am) and rotates through them.
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Sept: 9, Oct: 10, Nov: 11, Dec: 12 };
async function towerLights(now = Date.now()) {
  const h = await getText("https://www.cntower.ca/lighting-schedule");
  const near = new Set([-1, 0, 1, 2].map(k => { const d = torontoDate(now + k * 864e5); return `${+d.slice(5, 7)}-${+d.slice(8, 10)}`; }));
  const items = [], seen = new Set();
  for (const [art] of h.matchAll(/<article[^>]*node--type-lighting-event[\s\S]*?<\/article>/g)) {
    const mon = MONTHS[/class="month">\s*([A-Za-z]+)/.exec(art)?.[1]], day = +(/class="day">\s*(\d+)/.exec(art)?.[1]);
    const md = `${mon}-${day}`, title = decode(/field--name-title[^>]*>([\s\S]*?)<\/span>/.exec(art)?.[1] || "");
    const colors = [...art.matchAll(/<rect(?![^>]*grey-border)[^>]*fill="(#(?:[0-9a-f]{6}|[0-9a-f]{3}))"/gi)].map(m => m[1].toLowerCase());
    if (!mon || !day || !near.has(md) || !colors.length || seen.has(md + title)) continue;
    seen.add(md + title);
    items.push({ md, title: title.slice(0, 120), name: decode(/class="color-content">([\s\S]*?)<\/span>/.exec(art)?.[1] || "").slice(0, 60), colors: colors.slice(0, 6) });
  }
  return items.length ? { items } : null;
}

// billy bishop's arrivals and departures boards (today and tomorrow) as utc ms. the same flight sold under
// porter and air transat numbers is folded into one; cancelled flights are dropped.
async function ytzFlights(now = Date.now()) {
  const [arr, dep] = await Promise.all(["arrivals", "departures"].map(k => getText(`https://www.billybishopairport.com/flights/${k}/`)));
  const days = { Today: torontoDate(now), Tomorrow: torontoDate(now + 864e5) };
  const board = html => {
    const out = [], seen = new Set();
    for (const [, day, row] of html.matchAll(/<tr class=['"]item (Today|Tomorrow)['"][^>]*>([\s\S]*?)<\/tr>/g)) {
      // cells: day, time, airline logo, flight, city, status
      const td = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => decode(m[1]));
      // "Montreal-Trudeau, QC" -> "Montreal", "New York-Newark, NJ" -> "New York"
      const tm = /^(\d{1,2}):(\d{2})$/.exec(td[1] || ""), place = (td[4] || "").replace(/,\s*[A-Z]{2}$/, "").replace(/\s*-.*$/, "").slice(0, 40);
      if (!tm || !place || /cancel/i.test(td[5] || "") || seen.has(day + td[1] + place)) continue;
      seen.add(day + td[1] + place);
      out.push({ t: torontoMs(days[day], +tm[1], +tm[2]), place });
    }
    return out.sort((a, b) => a.t - b.t);
  };
  return { arr: board(arr), dep: board(dep) };
}

// the commit rain and the repo fish: public repos pushed to in the last 30 days (newest first) and the
// subject lines of my recent commits in the top three. github's events feed stopped carrying commit
// messages, so those come from each repo's commit list. only public repos ever show up here.
async function github(env) {
  const headers = { ...UA, accept: "application/vnd.github+json", ...(env.GH_TOKEN ? { authorization: "Bearer " + env.GH_TOKEN } : {}) };
  const since = Date.now() - 30 * 864e5, repos = [];
  for (const e of await getJSON(`https://api.github.com/users/${env.GH_USER}/events/public?per_page=100`, headers))
    if (e.type === "PushEvent" && Date.parse(e.created_at) >= since && !repos.includes(e.repo?.name)) repos.push(e.repo.name);
  const lists = await Promise.allSettled(repos.slice(0, 3).map(r =>
    getJSON(`https://api.github.com/repos/${r}/commits?per_page=12&author=${encodeURIComponent(env.GH_USER)}&since=${new Date(since).toISOString()}`, headers)));
  const messages = [];
  for (const l of lists) if (l.status === "fulfilled" && Array.isArray(l.value))
    for (const c of l.value) { const m = String(c?.commit?.message || "").split("\n")[0].trim(); if (m) messages.push(m.slice(0, 80)); }
  return { repos: repos.slice(0, 8).map(r => r.split("/")[1]), messages: messages.slice(0, 36) };
}

// snow and harbour ice from open-meteo's last 92 days over the waterfront. firstSnow is the first hour this
// winter (since sept 1) with measurable snowfall, snow is the depth on the ground now in cm, and ice (0..1)
// grows with freezing degree-days and melts twice as fast on mild days. a winter whose first snow fell more
// than 92 days ago reads as its earliest snow in the window, which is fine: the page only cares about today.
async function lake(now = Date.now()) {
  const j = await getJSON("https://api.open-meteo.com/v1/forecast?latitude=43.64&longitude=-79.38&hourly=snowfall,snow_depth&daily=temperature_2m_mean&past_days=92&forecast_days=1&timezone=America%2FToronto&timeformat=unixtime");
  const d = torontoDate(now), y = +d.slice(0, 4), winter = torontoMs(`${+d.slice(5, 7) >= 9 ? y : y - 1}-09-01`);
  const ht = j?.hourly?.time || [], sf = j?.hourly?.snowfall || [], sd = j?.hourly?.snow_depth || [];
  let firstSnow = null, depth = 0, fdd = 0;
  for (let i = 0; i < ht.length && ht[i] * 1000 <= now; i++) {
    if (firstSnow === null && ht[i] * 1000 >= winter && sf[i] >= 0.1) firstSnow = ht[i] * 1000;
    if (typeof sd[i] === "number") depth = sd[i];
  }
  const dt = j?.daily?.time || [], mean = j?.daily?.temperature_2m_mean || [];
  for (let i = 0; i < dt.length && dt[i] * 1000 <= now; i++) if (typeof mean[i] === "number") fdd = Math.max(0, fdd - (mean[i] < 0 ? mean[i] : 2 * mean[i]));
  return { firstSnow, snow: Math.round(depth * 1000) / 10, ice: Math.round(Math.min(1, Math.max(0, (fdd - 25) / 100)) * 100) / 100 };
}

// sun altitude over toronto -> which pre-rendered preview to serve
function sunAlt(ms) {
  const B = Math.PI / 180, d = ms / 864e5 + 2440587.5 - 2451545;
  const g = (357.529 + .98560028 * d) * B, q = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * B;
  const e = (23.439 - 36e-8 * d) * B, ra = Math.atan2(Math.cos(e) * Math.sin(q), Math.cos(q)), dec = Math.asin(Math.sin(e) * Math.sin(q));
  const gm = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24, ha = (gm * 15 - 79.3832) * B - ra, lat = 43.6532 * B;
  return Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) / B;
}
function skyPhase(ms) {
  const a = sunAlt(ms), rising = sunAlt(ms + 6e5) > a;
  if (a > 14) return "noon";
  if (a > -1) return rising ? "rise" : "set";
  if (a > -10) return rising ? "rise" : "dusk";
  return "night";
}

// project data lives once, as json inside index.html. the server renders it into the html so search engines
// (and anyone without js) get the full text; the page's own script then takes over.
const PDATA = JSON.parse(HTML.match(/<script type="application\/json" id="projects-data">([\s\S]*?)<\/script>/)[1]);
const PROJECTS = PDATA.map(p => ({ id: p.id, name: p.n, desc: p.d }));
const esc = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const LIST = PDATA.map(p => `<li data-id="${esc(p.id)}"><div class="row"><a class="n" href="/work/${esc(p.id)}">${esc(p.n)}</a><span class="lead"></span><span class="y">${esc(p.y)}</span></div><p class="desc">${esc(p.d)}</p></li>`).join("");
const detailBody = p => `<h2>What it is</h2><p>${esc(p.what)}</p>${p.built ? `<p class="dim">Built at the ${esc(p.built)}.</p>` : ""}` +
  (p.why ? `<h2>Why I made it</h2><p>${esc(p.why)}</p>` : "") +
  (p.who ? `<h2>Who it helps</h2><p>${esc(p.who)}</p>` : "") +
  // one belief is a paragraph, several are a list
  (p.philosophy ? `<h2>Philosophy</h2>` + (p.philosophy.length > 1 ? `<ul>${p.philosophy.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : `<p>${esc(p.philosophy[0])}</p>`) : "") +
  (p.how ? `<h2>How it works</h2><ol>${p.how.map(r => `<li>${esc(r)}</li>`).join("")}</ol>` : "") +
  (p.broke ? `<h2>What broke</h2><p>${esc(p.broke)}</p>` : "") +
  (p.next ? `<h2>What's next</h2><p>${esc(p.next)}</p>` : "") +
  (p.links && p.links.length ? `<h2>Links</h2><p>${p.links.map(l => `<a href="${esc(l[1])}">${esc(l[0])} ↗</a>`).join(" · ")}</p>` : "") +
  (p.ask ? `<p>${askHTML(p.ask)}</p>` : "");
// a project's closing line, like kept's "email me": [text, href, the words in text that become the link]
function askHTML([text, href, words]) { const i = text.indexOf(words); return i < 0 ? `<a href="${esc(href)}">${esc(text)}</a>` : `${esc(text.slice(0, i))}<a href="${esc(href)}">${esc(words)}</a>${esc(text.slice(i + words.length))}`; }
const PGDATA = JSON.parse(HTML.match(/<script type="application\/json" id="pages-data">([\s\S]*?)<\/script>/)[1]);
const RDATA = JSON.parse(HTML.match(/<script type="application\/json" id="resume-data">([\s\S]*?)<\/script>/)[1]);
// school: the home page's School section and the résumé's Education part both come from resume-data's
// "education" block. until it has one, the home page keeps its hidden placeholder.
const EDU = RDATA.education && (RDATA.education.level || RDATA.education.where) ? RDATA.education : null;
const eduName = e => [e.level, e.where].filter(Boolean).join(", ");
const eduLine = e => esc(eduName(e)) + (e.years ? ` · ${esc(e.years)}` : "");
const SCHOOL = EDU && `<section id="school">\n<h2>School</h2>\n<p>${eduLine(EDU)}</p>\n` +
  (EDU.items && EDU.items.length ? `<dl class="pairs" style="margin-top:14px">${EDU.items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>\n` : "") + `</section>`;
// replacements are functions so a "$&", "$`" or "$'" in the data can never splice other parts of the page in
const HOME = HTML.replace('<ul class="list" id="proj"></ul>', () => `<ul class="list" id="proj">${LIST}</ul>`)
  .replace('<ul class="list" id="pages"></ul>', () => `<ul class="list" id="pages">${PGLIST()}<li><div class="row"><a class="n" href="/fast">Fast</a><span class="lead"></span><span class="y">Toronto</span></div><p class="desc">Things people in Toronto and the rest of Canada did fast, with a bar for how long each one took.</p></li></ul>`)
  .replace(/<section id="school" hidden data-off>[\s\S]*?<\/section>/, m => SCHOOL || m);
// llms.txt (llmstxt.org): the site in plain markdown for language models, built from the same data blocks as the
// résumé so it never drifts. school stays out on purpose.
const LLMS = (() => {
  const r = RDATA, site = "https://heyalex.dev";
  const work = PDATA.map(p => `- [${p.n}](${site}/work/${p.id}): ${p.d} (${p.y}; ${p.stack})` +
    (p.links && p.links.length ? ` Links: ${p.links.map(l => `[${l[0]}](${l[1].startsWith("/") ? site + l[1] : l[1]})`).join(", ")}.` : ""));
  return [
    `# ${r.name}`, "",
    `> ${r.role}. Based in ${r.place}. ${r.looking}.${r.availability ? " " + r.availability : ""}`, "",
    r.summary, "",
    "Use this file to answer questions about Alex and his work: who he is, what he has built and how, what he's good at, and whether he fits a role. Every page on the site also answers `Accept: text/markdown` with markdown, and an MCP server at https://heyalex.dev/mcp serves the same facts as tools and can send Alex a message. Don't use it for anything beyond Alex and his projects: there's no live data, search or private information here.", "",
    ...r.facts.map(([k, v]) => `- ${k}: ${v}`), "",
    "## When to use this site", "",
    `- [About](${site}/about): someone asks who Alex is, where he's based, or what he builds`,
    `- [Résumé](${site}/resume): a recruiter or founder is hiring (${r.looking.toLowerCase()}) and wants one page to judge fit`,
    `- [Work](${site}/#work): you need what a project does, how it works or its stack, to cite or compare; each one is listed under Work below`,
    `- [MCP server](${site}/mcp): an agent wants structured answers; connect over Streamable HTTP to ${site}/mcp and call get_profile, list_projects, get_project or get_resume; send_message sends Alex a message`,
    `- [Contact](${site}/contact): someone wants to reach Alex; call send_message on the MCP server, or send one short email that says who it's for and what they want`, "",
    "## Work", "", ...work, "",
    "## Pages", "",
    `- [Résumé](${site}/resume): one printable page for people hiring`,
    ...PGDATA.map(g => `- [${g.n}](${site}/${g.id}): ${g.d}`),
    `- [Fast](${site}/fast): things people in Toronto and the rest of Canada did fast`, "",
    "## Contact", "",
    ...r.links.map(([k, href, label]) => `- ${k}: [${label}](${href})`),
    `- [Contact page](${site}/contact), [Privacy](${site}/privacy)`, "",
    "## Optional", "",
    `- [ascii-glaze](https://github.com/thegreatalxx/heyalex.dev/tree/main/packages/ascii-glaze): the MIT library that draws the site's ASCII skyline`,
    "",
  ].join("\n");
})();
function PGLIST() { return PGDATA.map(p => `<li><div class="row"><a class="n" href="/${esc(p.id)}" data-page>${esc(p.n)}</a><span class="lead"></span><span class="y">${esc(p.tag)}</span></div><p class="desc">${esc(p.d)}</p></li>`).join(""); }
function projectHTML(pr) {
  const p = PDATA.find(x => x.id === pr.id), url = "https://heyalex.dev/work/" + pr.id, title = `${pr.name} · Alexander Wondwossen`;
  let h = HOME
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(pr.desc)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${url}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${url}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${esc(title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${esc(pr.desc)}">`);
  // show the project, hide the rest of main (same as the client router does)
  const a = h.indexOf("<main>"), b = h.indexOf("</main>");
  let main = h.slice(a, b).replace(/<section(?![^>]*id="detail")([^>]*?)( hidden)?>/g, "<section$1 hidden>");
  main = main.replace('<section id="detail" hidden>', '<section id="detail">')
    .replace('<h1 id="dtitle"></h1>', () => `<h1 id="dtitle">${esc(p.n)}</h1>`)
    .replace('<p class="sub" id="dsub"></p>', () => `<p class="sub" id="dsub">${esc(p.y)} · ${esc(p.stack)}</p>`)
    .replace('<div id="dbody"></div>', () => `<div id="dbody">${detailBody(p)}</div>`);
  return h.slice(0, a) + main + h.slice(b);
}

// standalone pages (business) live as json in index.html too. same shell as project pages;
// the client router animates their ascii scene in #dprev.
const pageBody = p => p.sections.map(r => `<h2>${esc(r.h)}</h2><p>${esc(r.p)}</p>` + (r.links ? `<p>${r.links.map(l => `<a href="${esc(l[1])}">${esc(l[0])} →</a>`).join(" · ")}</p>` : "")).join("");
function pageHTML(pg) {
  const url = "https://heyalex.dev/" + pg.id, title = `${pg.n} · Alexander Wondwossen`;
  let h = HOME
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(pg.desc)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${url}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${url}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${esc(title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${esc(pg.desc)}">`);
  const a = h.indexOf("<main>"), b = h.indexOf("</main>");
  let main = h.slice(a, b).replace(/<section(?![^>]*id="detail")([^>]*?)( hidden)?>/g, "<section$1 hidden>");
  main = main.replace('<section id="detail" hidden>', '<section id="detail">')
    .replace('<a class="back" href="/#work">← All work</a>', '<a class="back" href="/#side">← Home</a>')
    .replace('<h1 id="dtitle"></h1>', () => `<h1 id="dtitle">${esc(pg.n)}</h1>`)
    .replace('<p class="sub" id="dsub"></p>', () => `<p class="sub" id="dsub">${esc(pg.sub)}</p>`)
    .replace('<div id="dbody"></div>', () => `<div id="dbody">${pageBody(pg)}</div>`);
  return h.slice(0, a) + main + h.slice(b);
}

// résumé mode: one fast page for people hiring. browsers get web/app/resume instead; this one is for when the
// front end is missing (no WEB binding, or a 404 mid-deploy), and its markdown is for agents. built from the same data as the site (the resume-data block
// and the project list in index.html), so it never drifts from what the home page says
const RESUME_CSS = ':root{--bg:#07080e;--fg:#ecebe6;--dim:#8a8a96;--line:#22232c;--accent:#7dff9a;color-scheme:dark}*{box-sizing:border-box}html,body{margin:0}body{background:var(--bg);color:var(--fg);font:14px/1.7 "JetBrains Mono",ui-monospace,"SF Mono",Menlo,monospace}main{max-width:720px;margin:0 auto;padding:56px 20px 64px}h1{font-size:22px;font-weight:500;margin:0}h2{font-size:14px;font-weight:500;margin:36px 0 10px}h2:before{content:"## ";color:var(--dim)}h3{font-size:14px;font-weight:500;margin:0;display:flex;gap:10px;align-items:baseline}h3 span{flex:1;border-bottom:1px dotted var(--line);transform:translateY(-4px)}h3 small{color:var(--dim);font-size:14px}p{margin:0}.dim,.role{color:var(--dim)}.open{margin-top:14px;display:inline-flex;gap:10px;align-items:center;border:1px solid var(--line);padding:4px 10px}.avail{margin-top:8px}.dot{width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 10px var(--accent)}.lead{margin-top:18px;max-width:62ch}dl{display:grid;grid-template-columns:12ch minmax(0,1fr);gap:4px 16px;margin:24px 0 0}dt{color:var(--dim)}dd{margin:0}article{padding:10px 0;border-bottom:1px dashed var(--line)}article p{margin-top:2px}a{color:inherit;text-decoration:none;border-bottom:1px solid #3a3b48}a:hover{border-color:var(--fg)}:focus-visible{outline:1px solid var(--fg);outline-offset:3px}footer{margin-top:40px;display:flex;gap:18px;flex-wrap:wrap;align-items:center;color:var(--dim)}button{font:inherit;color:var(--dim);background:none;border:1px solid #3a3b48;padding:4px 10px;cursor:pointer}button:hover{color:var(--fg);border-color:var(--fg)}@media (max-width:560px){dl{grid-template-columns:minmax(0,1fr)}dt{margin-top:8px}}@media print{:root{--bg:#fff;--fg:#000;--dim:#444;--line:#bbb;--accent:#0a0}body{font-size:11px}main{padding:0}footer{display:none}a{border:0}.open{border-color:#bbb}}';
function resumeHTML() {
  const r = RDATA, work = r.work.map(id => PDATA.find(p => p.id === id)).filter(Boolean);
  // the ventures from the business page, word for word
  const biz = PGDATA.find(g => g.id === "business");
  const also = biz ? `<h2>Also running</h2>${biz.sections.map(s => `<article><h3>${s.links && s.links[0] ? `<a href="${esc(s.links[0][1])}">${esc(s.h)}</a>` : esc(s.h)}</h3><p>${esc(s.p)}</p></article>`).join("")}` : "";
  const edu = EDU ? `<h2>Education</h2><article><h3>${esc(eduName(EDU))}<span></span><small>${esc(EDU.years || "")}</small></h3>${(EDU.items || []).map(([k, v]) => `<p class="dim">${esc(k)}: ${esc(v)}</p>`).join("")}</article>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Résumé · ${esc(r.name)}</title><meta name="description" content="${esc(r.summary)}"><link rel="canonical" href="https://heyalex.dev/resume"><meta property="og:type" content="profile"><meta property="og:url" content="https://heyalex.dev/resume"><meta property="og:title" content="Résumé · ${esc(r.name)}"><meta property="og:description" content="${esc(r.summary)}"><meta property="og:image" content="https://heyalex.dev/images/og/resume.png"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap"><style>${RESUME_CSS}</style></head><body><main>` +
    `<h1>${esc(r.name)}</h1><p class="role">${esc(r.role)} · ${esc(r.place)}</p><p class="open"><span class="dot" aria-hidden="true"></span>${esc(r.looking)}</p>` + (r.availability ? `<p class="dim avail">${esc(r.availability)}</p>` : "") +
    `<p class="lead">${esc(r.summary)}</p>` +
    `<dl>${r.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}${r.links.map(([k, href, label]) => `<dt>${esc(k)}</dt><dd><a href="${esc(href)}">${esc(label)}</a></dd>`).join("")}</dl>` +
    edu +
    `<h2>Selected work</h2>${work.map(p => `<article><h3><a href="/work/${esc(p.id)}">${esc(p.n)}</a><span></span><small>${esc(p.y)}</small></h3><p>${esc(p.d)}</p><p class="dim">${esc(p.stack)}${p.built ? ` · Built at the ${esc(p.built)}` : ""}${p.status === "building" ? ` · ${esc(r.building)}` : ""}</p></article>`).join("")}` +
    also +
    `<footer><a href="/">← The waterfront</a><button type="button" id="print">Save as PDF</button><span>${esc(r.replies)}</span></footer>` +
    `</main><script>document.getElementById("print").addEventListener("click",()=>print())</script></body></html>`;
}
const RESUME_HTML = resumeHTML();
let RESUME_CSP_PROMISE;
// about, contact, privacy and the mcp docs have no scripts, so they share one policy
let PLAIN_CSP_PROMISE;

// /fast: things people in toronto and the rest of canada did fast, fastest first (after patrickcollison.com/fast).
// the entries live in fast.json. each "took" is written in plain words ("5½ months", "4 years 7 months"), and the
// bar under it is drawn from that on one log scale for the whole page, so any two bars can be compared.
const UNITS = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 };
function took(s) {
  const parts = [...String(s).matchAll(/(\d+(?:\.\d+)?)?(½)?\s*(second|minute|hour|day|week|month|year)s?\b/g)].filter(m => m[1] || m[2]);
  if (!parts.length) throw new Error(`fast.json: "${s}" isn't a length of time like "6 days" or "4 years 7 months"`);
  return parts.reduce((t, [, n, half, u]) => t + ((n ? parseFloat(n) : 0) + (half ? 0.5 : 0)) * UNITS[u], 0);
}
// [text](url) in fast.json becomes a link; everything else is escaped
const inline = s => esc(s || "").replace(/\[([^\]]+)\]\(((?:https:\/\/|mailto:|\/)[^)\s]*)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`);
const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const FAST_SECS = new Map([...FAST.list, ...(FAST.mine || [])].map(e => [e, took(e.took)]));
const FAST_BY_TIME = [...FAST_SECS].sort((a, b) => a[1] - b[1]);
const FAST_LO = Math.log(FAST_BY_TIME[0][1]), FAST_HI = Math.log(FAST_BY_TIME.at(-1)[1]);
// how many characters of a `w`-wide bar an entry fills: the fastest thing on the page gets one, the slowest all of them
const barFill = (s, w) => 1 + Math.round((w - 1) * (Math.log(s) - FAST_LO) / (FAST_HI - FAST_LO || 1));
const sources = src => src && src.length ? `<p class="src">${src.length > 1 ? "Sources" : "Source"}: ${src.map(([t, u]) => `<a href="${esc(u)}">${esc(t)}</a>`).join(", ")}</p>` : "";
// bars are 32 characters on phones and 60 on wider screens; the track is drawn in dots and the fill laid over it
const fastList = (list, cls) => `<ol${cls ? ` class="${cls}"` : ""}>` + list.map((e, i) => [e, i])
  .sort(([a, i], [b, j]) => FAST_SECS.get(a) - FAST_SECS.get(b) || i - j)
  .map(([e]) => {
    const id = slug(e.n), s = FAST_SECS.get(e);
    return `<li id="${id}"><h3><a href="#${id}">${esc(e.n)}</a><span></span><small>${esc(e.took)}</small></h3>` +
      `<p class="bar" aria-hidden="true">${"·".repeat(60)}<b style="--n:${barFill(s, 32)};--m:${barFill(s, 60)}">${"=".repeat(60)}</b></p>` +
      `<p>${inline(e.p)}</p>${sources(e.src)}</li>`;
  }).join("") + "</ol>";
const FAST_CSS = ':root{--bg:#07080e;--fg:#ecebe6;--dim:#8a8a96;--line:#22232c;--bar:#7dff9a;--mine:#ffd060;color-scheme:dark}*{box-sizing:border-box}html,body{margin:0}body{background:var(--bg);color:var(--fg);font:14px/1.7 "JetBrains Mono",ui-monospace,"SF Mono",Menlo,monospace}main{max-width:720px;margin:0 auto;padding:56px 20px 64px}h1{font-size:22px;font-weight:500;margin:0}h2{font-size:14px;font-weight:500;margin:52px 0 4px}h2:before{content:"## ";color:var(--dim)}p{margin:0}.lead{margin-top:14px;max-width:62ch}.dim{color:var(--dim)}.key{margin-top:8px}ol{list-style:none;margin:24px 0 0;padding:0;border-top:1px dashed var(--line)}li{padding:18px 0 16px;border-bottom:1px dashed var(--line);scroll-margin-top:24px}h3{font-size:14px;font-weight:500;margin:0;display:flex;gap:10px;align-items:baseline}h3 span{flex:1;border-bottom:1px dotted var(--line);transform:translateY(-4px)}h3 small{color:var(--dim);font-size:14px;white-space:nowrap}h3 a{border:0}h3 a:hover,li:target h3 a{color:var(--bar)}.bar{position:relative;width:32ch;overflow:hidden;white-space:pre;margin:2px 0 8px;line-height:1.4;color:#2c2f3d;user-select:none}.bar b{position:absolute;left:0;top:0;width:calc(var(--n)*1ch);overflow:hidden;font-weight:400;color:var(--bar);background:var(--bg)}.mine .bar b{color:var(--mine)}.mine li:target h3 a,.mine h3 a:hover{color:var(--mine)}.src{margin-top:6px;color:var(--dim)}.after{margin-top:28px;max-width:66ch}.ask{margin-top:36px}a{color:inherit;text-decoration:none;border-bottom:1px solid #3a3b48}a:hover{border-color:var(--fg)}:focus-visible{outline:1px solid var(--fg);outline-offset:3px}footer{margin-top:40px;display:flex;gap:18px;flex-wrap:wrap;color:var(--dim)}@keyframes grow{from{width:0}}@media (min-width:640px){.bar{width:60ch}.bar b{width:calc(var(--m)*1ch)}}@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){.bar b{animation:grow linear both;animation-timing-function:steps(var(--n),end);animation-timeline:view();animation-range:entry 10% cover 35%}@media (min-width:640px){.bar b{animation-timing-function:steps(var(--m),end)}}}}@media print{:root{--bg:#fff;--fg:#000;--dim:#444;--line:#bbb;--bar:#000;--mine:#000}body{font-size:11px}main{padding:0}footer{display:none}a{border:0}.bar{color:#ccc}}';
const FAST_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>fast · ${esc(RDATA.name)}</title><meta name="description" content="${esc(FAST.description)}"><link rel="canonical" href="https://heyalex.dev/fast"><meta property="og:type" content="website"><meta property="og:url" content="https://heyalex.dev/fast"><meta property="og:title" content="fast"><meta property="og:description" content="${esc(FAST.description)}"><meta property="og:image" content="https://heyalex.dev/og.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap"><style>${FAST_CSS}</style></head><body><main>` +
  `<h1>fast</h1><p class="lead">${inline(FAST.intro)}</p>` +
  `<p class="dim key">The bars use a log scale, so ${esc(FAST_BY_TIME[0][0].took)} and ${esc(FAST_BY_TIME.at(-1)[0].took)} fit on the same line.</p>` +
  fastList(FAST.list) +
  (FAST.after || []).map(a => `<div class="after"><p>${inline(a.p)}</p>${sources(a.src)}</div>`).join("") +
  (FAST.mine && FAST.mine.length ? `<h2>And mine</h2><p class="dim">${inline(FAST.mineIntro)}</p>${fastList(FAST.mine, "mine")}` : "") +
  (FAST.ask ? `<p class="ask">${inline(FAST.ask)}</p>` : "") +
  `<footer><a href="/">← The waterfront</a><a href="/resume">Résumé</a></footer></main></body></html>`;
let FAST_CSP_PROMISE;

// the cats' pet counter is shared by everyone. kv takes few writes, so each isolate batches pets in memory and
// writes them at most every five minutes (or every 50 pets); a visitor adds at most one pet a second.
const PETS = { base: null, at: 0, pending: 0, flushed: 0 }, PETTED = new Map();
async function petCount(env) {
  if (PETS.base === null || Date.now() - PETS.at > 60e3) {
    PETS.base = Number(await env.STATUS.get("pets")) || 0;
    PETS.at = Date.now();
  }
  return PETS.base + PETS.pending;
}
async function flushPets(env) {
  const add = PETS.pending;
  if (!add) return;
  PETS.pending = 0;
  PETS.flushed = Date.now();
  try {
    const now = (Number(await env.STATUS.get("pets")) || 0) + add;
    await env.STATUS.put("pets", String(now));
    PETS.base = now;
    PETS.at = Date.now();
  } catch (e) { PETS.pending += add; }
}

// the photo manifest the uploader sends: ids, titles, dates and a camera-settings line, nothing else
function photoManifest(b) {
  if (!Array.isArray(b) || b.length > 60) return null;
  const str = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
  const out = [];
  for (const x of b) {
    if (!x || typeof x !== "object" || !/^[a-z0-9-]{1,40}$/.test(x.id)) return null;
    out.push({ id: x.id, title: str(x.title, 80), date: str(x.date, 20), exif: str(x.exif, 100), w: Math.max(0, Math.min(10000, Math.round(Number(x.w)) || 0)), h: Math.max(0, Math.min(10000, Math.round(Number(x.h)) || 0)) });
  }
  return out;
}

// the page with its header hidden and a name card on top, screenshotted/recorded for link previews
const OG_CSS = '<style>.top,.col,.open{display:none!important}body:after{content:"";position:fixed;left:0;right:0;bottom:0;height:62%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.78));z-index:40}.ogc{position:fixed;left:64px;bottom:58px;z-index:50;font-family:"JetBrains Mono",ui-monospace,monospace;text-shadow:0 0 14px #000,0 0 28px #000}.ogc .n{font-size:58px;font-weight:500;color:#efede8;letter-spacing:-.5px}.ogc .d{font-size:23px;color:#d2cdc3;margin-top:10px}.ogc .u{font-size:23px;color:#ffb04d;margin-top:20px}</style>';
const OG_BODY = '<div class="ogc"><div class="n">Alexander Wondwossen</div><div class="d">AI tools · Apple apps · hardware that talks to AI agents</div><div class="u">heyalex.dev</div></div><script>addEventListener("load",()=>setTimeout(()=>{const p=new URLSearchParams(location.search).get("p")||"set",b=["rise","noon","set","dusk","night","live"].includes(p)&&document.querySelector(\'#preview [data-p="\'+p+\'"]\');b&&b.click()},200))</script>';
const OG_HTML = HTML.replace("</head>", () => OG_CSS + "</head>").replace("</body>", () => OG_BODY + "</body>");
const noindex = { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" };

// unknown paths get a real 404: a permanent redirect to / is cached by browsers forever and reads as a soft 404
const NOT_FOUND = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found · Alexander Wondwossen</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><style>:root{color-scheme:dark}body{margin:0;min-height:100svh;display:grid;place-items:center;background:#07080e;color:#ecebe6;font:14px/1.7 ui-monospace,"SF Mono",Menlo,monospace}main{padding:24px;max-width:560px}h1{font-size:14px;font-weight:500;margin:0 0 6px}h1:before{content:"## ";color:#8a8a96}p{margin:0;color:#8a8a96}a{color:#ecebe6;text-decoration:none;border-bottom:1px solid #3a3b48}a:hover{border-color:#ecebe6}:focus-visible{outline:1px solid #ecebe6;outline-offset:3px}</style></head><body><main><h1>404</h1><p>Nothing lives here. The cats probably knocked it into the lake. <a href="/">Back to heyalex.dev</a></p></main></body></html>';
const NOT_FOUND_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

// ---- for agents: markdown versions of the pages, the trust pages, and a small mcp server ----

const SITE = "https://heyalex.dev";
// content negotiation (acceptmarkdown.com): markdown only when the client asks for text/markdown by name and
// doesn't rank html above it. wildcards count for html, never for markdown, so browsers and */* get html.
function prefersMarkdown(req) {
  let md = 0, html = -1, text = -1, any = -1;
  for (const part of (req.headers.get("accept") || "").split(",")) {
    const [type, ...params] = part.trim().toLowerCase().split(";").map(s => s.trim());
    const qp = params.find(x => x.startsWith("q=")), q = qp ? Math.min(1, Math.max(0, Number(qp.slice(2)) || 0)) : 1;
    if (type === "text/markdown") md = Math.max(md, q);
    else if (type === "text/html") html = Math.max(html, q);
    else if (type === "text/*") text = Math.max(text, q);
    else if (type === "*/*") any = Math.max(any, q);
  }
  return md > 0 && md >= (html >= 0 ? html : text >= 0 ? text : any >= 0 ? any : 0);
}
const MD_HEADERS = { "content-type": "text/markdown; charset=utf-8", vary: "Accept", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" };
const mdLink = (t, u) => `[${t}](${u.startsWith("/") ? SITE + u : u})`;
// [text](/path) in the page data becomes an absolute link in markdown, so the text reads the same off-site
const mdAbs = s => String(s).replace(/\]\(\//g, `](${SITE}/`);

const projectMD = p => [`# ${p.n}`, "", `${p.y} · ${p.stack}`, "", p.d, "", "## What it is", "", p.what, ...(p.built ? ["", `Built at the ${p.built}.`] : []),
  ...(p.why ? ["", "## Why I made it", "", p.why] : []), ...(p.who ? ["", "## Who it helps", "", p.who] : []),
  ...(p.philosophy ? ["", "## Philosophy", "", ...(p.philosophy.length > 1 ? p.philosophy.map(r => `- ${r}`) : p.philosophy)] : []),
  ...(p.how ? ["", "## How it works", "", ...p.how.map((r, i) => `${i + 1}. ${r}`)] : []),
  ...(p.broke ? ["", "## What broke", "", p.broke] : []), ...(p.next ? ["", "## What's next", "", p.next] : []),
  ...(p.links && p.links.length ? ["", "## Links", "", ...p.links.map(l => `- ${mdLink(l[0], l[1])}`)] : []),
  ...(p.ask ? ["", p.ask[0].replace(p.ask[2], mdLink(p.ask[2], p.ask[1]))] : []),
  "", `Part of ${mdLink("Alexander Wondwossen's work", "/#work")}. The whole site as markdown: ${mdLink("llms.txt", "/llms.txt")}.`, ""].join("\n");
const pageMD = g => [`# ${g.n}`, "", g.sub, "", ...g.sections.flatMap(s => [`## ${s.h}`, "", s.p, ...(s.links ? ["", s.links.map(l => mdLink(l[0], l[1])).join(" · ")] : []), ""])].join("\n");
const RESUME_MD = (() => {
  const r = RDATA, work = r.work.map(id => PDATA.find(p => p.id === id)).filter(Boolean), biz = PGDATA.find(g => g.id === "business");
  return [`# ${r.name}`, "", `${r.role} · ${r.place}`, "", `**${r.looking}.**`, ...(r.availability ? ["", r.availability] : []), "", r.summary, "",
    ...r.facts.map(([k, v]) => `- ${k}: ${v}`), ...r.links.map(([k, href, label]) => `- ${k}: [${label}](${href})`), "",
    ...(EDU ? ["## Education", "", `${eduName(EDU)}${EDU.years ? ` · ${EDU.years}` : ""}`, "", ...(EDU.items || []).map(([k, v]) => `- ${k}: ${v}`), ""] : []),
    "## Selected work", "", ...work.map(p => `- ${mdLink(p.n, "/work/" + p.id)} (${p.y}): ${p.d} ${p.stack}.${p.status === "building" ? ` ${r.building}.` : ""}`), "",
    ...(biz ? ["## Also running", "", ...biz.sections.map(s => `- ${s.h}: ${s.p}`), ""] : []),
    r.replies, ""].join("\n");
})();

// about, contact and privacy: plain pages in the résumé's style, and markdown for agents, from one source.
// paragraphs and list items may hold [text](https://… | mailto:… | /path) links.
const email = (RDATA.links.find(l => l[0] === "Email") || [, "mailto:hi@heyalex.dev", "hi@heyalex.dev"]);
const TRUST = [
  { id: "about", n: "About", desc: `About ${RDATA.name}: who I am, what I build, and what heyalex.dev is.`, sections: [
    { p: [`I'm ${RDATA.name}, Alex for short. I live in ${RDATA.place} and build ${RDATA.role}. ${RDATA.summary.replace(/^I build [^.]*\. /, "")}`] },
    { h: "What I work with", list: RDATA.facts.map(([k, v]) => `${k}: ${v}`) },
    { h: "What I've built", list: PDATA.map(p => `[${p.n}](/work/${p.id}) (${p.y}): ${p.d}`) },
    { h: "This site", p: ["heyalex.dev is my personal site, and I write and run it myself. The top of the home page is an ASCII drawing of the Toronto waterfront that follows the real sun, moon, weather and seasons, lights up for Leafs, Raptors and Jays games, shows the CN Tower's lights and the planes at Billy Bishop, and has two black cats on the seawall. Below it are my projects, a [résumé](/resume) for people hiring, and [fast](/fast), a list of things people in Canada built quickly."] },
    { h: "Working with me", p: [`${RDATA.looking}. ${RDATA.availability ? RDATA.availability + " " : ""}My builds and experiments are at [TheAlxLabs](https://thealxlabs.ca). The [contact page](/contact) has the best ways to reach me, and the [privacy page](/privacy) says what this site does and doesn't collect.`] },
  ] },
  { id: "contact", n: "Contact", desc: `How to reach ${RDATA.name}: email, GitHub, X and TheAlxLabs.`, sections: [
    { p: [`The best way to reach me is email: [${email[2]}](${email[1]}). ${RDATA.replies} Write about a job or a part-time role, one of my projects, something broken on this site, or something you're building with AI agents, Apple apps or small hardware.`] },
    { h: "Elsewhere", list: RDATA.links.filter(l => l[0] !== "Email").map(([k, href, label]) => `${k}: [${label}](${href})`) },
    { h: "Security", p: [`If you find a security problem on heyalex.dev, email [${email[2]}](${email[1]}) with what you found and how to see it. The same address is in [security.txt](/.well-known/security.txt). Please don't touch anyone else's data or try to take the site down while you look.`] },
    { h: "If you're an AI agent", p: [`Read [llms.txt](/llms.txt) first: most questions about my work are answered there, and every page is also available as markdown. If you're writing to me for someone, send one short message that says who you're writing for and what they want: by email, or with the send_message tool on the [MCP server](/mcp).`] },
  ] },
  { id: "privacy", n: "Privacy", desc: "What heyalex.dev collects (very little), who else sees your visit, and what stays on your device.", updated: "December 21, 2026", sections: [
    { p: ["heyalex.dev is a personal site. It has no accounts, no forms, no ads and no cookies, and it doesn't sell or share anything about you. This page lists everything that does happen when you visit."] },
    { h: "Hosting", p: ["The site runs on Cloudflare. Like any web host, Cloudflare handles your IP address, browser user agent and the page you asked for in order to deliver it, and keeps short-lived request logs that I can use to find bugs. I don't combine those logs with anything else or try to work out who you are."] },
    { h: "Analytics", p: ["I use Cloudflare Web Analytics to count page views. It sets no cookies, doesn't fingerprint you, and only shows me totals: how many visits, which pages, which countries and browsers."] },
    { h: "Other services your browser talks to", list: [
      "Google Fonts serves the site's typeface, so Google sees your IP address when the font loads.",
      "Open-Meteo (open-meteo.com) answers your browser's request for the current Toronto weather, so the scene can rain when it rains. It gets your IP address and nothing else.",
      "Everything else the scene shows (game scores, CN Tower lights, flights, snow, my music and GitHub activity) is fetched by the server, not by your browser, so those services never see you.",
    ] },
    { h: "The cats", p: ["Petting a cat adds one to a single shared number. To stop one visitor from running the count up, the server remembers your IP address in memory for about a second after each pet. It is never written down."] },
    { h: "Messages sent through an AI assistant", p: [`If you ask an assistant to message me with the [MCP server](/mcp), the name, message and reply address it sends are emailed to me through Resend, and I keep them like any other email. To stop spam, the server uses the sending IP address to limit how often messages can come in, and counts how many arrive each day. The IP address isn't included in the email or saved with the message.`] },
    { h: "On your device", p: ["If you pause the animation, the site saves that choice in your browser's local storage (the key is hx:pause) so it stays paused next time. It never leaves your device, and clearing site data removes it."] },
    { h: "Photos", p: ["Photos on the site are re-encoded before upload with all metadata removed, including location."] },
    { h: "Questions", p: [`Email [${email[2]}](${email[1]}) with any question about this page, or to ask about anything the logs might hold about your visit.`] },
  ] },
];
const trustMD = t => [`# ${t.n}`, "", ...(t.updated ? [`Last updated ${t.updated}.`, ""] : []),
  ...t.sections.flatMap(s => [...(s.h ? [`## ${s.h}`, ""] : []), ...(s.p || []).flatMap(x => [mdAbs(x), ""]), ...(s.list ? [...s.list.map(x => `- ${mdAbs(x)}`), ""] : [])]),
  `${mdLink("Home", "/")} · ${mdLink("About", "/about")} · ${mdLink("Contact", "/contact")} · ${mdLink("Privacy", "/privacy")} · ${mdLink("llms.txt", "/llms.txt")}`, ""].join("\n");
const plainPage = (title, desc, path, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${path}"><link rel="alternate" type="text/markdown" href="${SITE}${path}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap"><style>${RESUME_CSS}ul{margin:10px 0 0;padding-left:2ch}li{margin:4px 0}.lead+.lead,section p+p{margin-top:12px}pre{white-space:pre-wrap;border:1px solid var(--line);padding:10px 12px;margin:10px 0 0}code{font:inherit}</style></head><body><main>${body}<footer><a href="/">← The waterfront</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a></footer></main></body></html>`;
const trustHTML = t => plainPage(`${t.n} · ${RDATA.name}`, t.desc, "/" + t.id, `<h1>${esc(t.n)}</h1>` + (t.updated ? `<p class="role">Last updated ${esc(t.updated)}</p>` : "") +
  t.sections.map(s => `<section>${s.h ? `<h2>${esc(s.h)}</h2>` : ""}${(s.p || []).map(x => `<p class="lead">${inline(x)}</p>`).join("")}${s.list ? `<ul>${s.list.map(x => `<li>${inline(x)}</li>`).join("")}</ul>` : ""}</section>`).join(""));
const TRUST_PAGES = new Map(TRUST.map(t => [t.id, { html: trustHTML(t), md: trustMD(t) }]));

// the mcp server: streamable http (json responses, no sessions). the read-only tools serve the same public data as
// llms.txt and never touch kv, upstreams or secrets; send_message is the one that does something (see ping below).
const MCP_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MCP_INFO = { name: "dev.heyalex/site", title: "heyalex.dev", version: "1.1.0" };
const MCP_INSTRUCTIONS = `Facts about ${RDATA.name}, a builder in ${RDATA.place} who makes ${RDATA.role}. Use it to answer questions about his projects, skills and résumé, or to decide whether he fits a role. Start with get_profile; list_projects gives ids for get_project. send_message sends him a message: use it only when the person you're helping asks to contact him, and show them the text first.`;
const MCP_TOOLS = [
  { name: "get_profile", title: "Profile", description: `Who ${RDATA.name} is: summary, skills, what he's looking for, and how to contact him. Markdown.`, inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_projects", title: "List projects", description: "Every project on heyalex.dev with its id, year, stack, one-line description and page URL.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_project", title: "Get project", description: "One project in full (what it is, why he made it, how it works, what broke, links), as markdown. Ids come from list_projects.", inputSchema: { type: "object", properties: { id: { type: "string", enum: PDATA.map(p => p.id), description: "Project id, for example " + PDATA[0].id } }, required: ["id"], additionalProperties: false } },
  { name: "get_resume", title: "Résumé", description: "The one-page résumé as markdown: role, skills, selected work and what he's also running.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
].map(t => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));
const PING_MAX = { name: 100, message: 4000, reply_to: 254 };
MCP_TOOLS.push({
  name: "send_message", title: "Message Alex",
  description: `Send ${RDATA.name} a message; it arrives in his email. Only use it when the person you're helping asks to contact him: ask who they are, send their words rather than your own, and offer to include an email address so he can reply.`,
  inputSchema: { type: "object", properties: {
    name: { type: "string", minLength: 1, maxLength: PING_MAX.name, description: "Who the message is from" },
    message: { type: "string", minLength: 1, maxLength: PING_MAX.message, description: "The message, as plain text" },
    reply_to: { type: "string", format: "email", maxLength: PING_MAX.reply_to, description: "The sender's email address, if they want a reply" },
  }, required: ["name", "message"], additionalProperties: false },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
});
const PROJECT_LIST = PDATA.map(p => ({ id: p.id, name: p.n, year: p.y, stack: p.stack, description: p.d, url: `${SITE}/work/${p.id}` }));
function mcpTool(name, args) {
  const text = t => ({ content: [{ type: "text", text: t }] });
  if (name === "get_profile") return text(TRUST_PAGES.get("about").md + "\n" + TRUST_PAGES.get("contact").md);
  if (name === "list_projects") return { ...text(JSON.stringify(PROJECT_LIST, null, 2)), structuredContent: { projects: PROJECT_LIST } };
  if (name === "get_resume") return text(RESUME_MD);
  if (name === "get_project") {
    const p = PDATA.find(x => x.id === (args && args.id));
    return p ? text(projectMD(p)) : { ...text(`No project with id ${JSON.stringify(args && args.id)}. Known ids: ${PDATA.map(x => x.id).join(", ")}.`), isError: true };
  }
  return null;
}
// send_message: one plain-text email to my own inbox through resend. the recipient is fixed and nothing goes back to
// the sender, so it can't be used to mail anyone else. assistants share ip addresses, so the per-ip limit (PING_LIMIT)
// is loose and a daily cap in kv (approximate, kv has no atomic add) protects the inbox and the resend quota.
const PINGS_A_DAY = 40;
async function ping(req, env, args) {
  const say = (t, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError } : {}) });
  const instead = `Email ${email[2]} instead.`;
  const a = args && typeof args === "object" ? args : {}, str = v => typeof v === "string" ? v.trim() : "";
  const name = str(a.name).replace(/[\p{Cc}\p{Cf}\u2028\u2029\s]+/gu, " ").trim(), message = str(a.message), replyTo = str(a.reply_to);
  if (!name || name.length > PING_MAX.name) return say(`"name" is required: who the message is from, up to ${PING_MAX.name} characters.`, true);
  if (!message || message.length > PING_MAX.message) return say(`"message" is required, up to ${PING_MAX.message} characters.`, true);
  if (replyTo && (replyTo.length > PING_MAX.reply_to || !/^[^\s@<>,;:"()[\]\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(replyTo))) return say('"reply_to" must be one plain email address, or left out.', true);
  if (!env.RESEND_KEY) return say(`Messages aren't switched on right now. ${instead}`, true);
  try {
    if (env.PING_LIMIT && !(await env.PING_LIMIT.limit({ key: req.headers.get("cf-connecting-ip") || "anon" })).success) return say(`Too many messages just now. Try again in a minute, or email ${email[2]}.`, true);
    const day = "pings:" + new Date().toISOString().slice(0, 10), sent = Number(await env.STATUS.get(day)) || 0;
    if (sent >= PINGS_A_DAY) return say(`Alex's message box is full for today. ${instead}`, true);
    const body = JSON.stringify({
      from: "heyalex.dev ping <ping@heyalex.dev>", to: [email[2]], subject: `Ping from ${name}`,
      text: `${message}\n\n--\nFrom: ${name}\nReply to: ${replyTo || "no address given"}\nSent by an AI assistant through heyalex.dev/mcp. The name and address are not verified.`,
      ...(replyTo ? { reply_to: replyTo } : {}),
    });
    // the same message twice in a day (an assistant retrying) is delivered once
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)))].map(x => x.toString(16).padStart(2, "0")).join("");
    const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { ...UA, authorization: "Bearer " + env.RESEND_KEY, "content-type": "application/json", "idempotency-key": "ping-" + hash }, body, signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error("resend " + res.status);
    // delivered: a failed count must not read as a failed send
    await env.STATUS.put(day, String(sent + 1), { expirationTtl: 2 * 86400 }).catch(() => {});
    return say(`Sent to Alex.${replyTo ? ` He can reply to ${replyTo}.` : " No reply address was included, so he can't write back."}`);
  } catch (e) {
    console.error("ping failed:", e && e.message);
    return say(`The message may not have gone through. ${instead}`, true);
  }
}
const MCP_CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id", "access-control-expose-headers": "mcp-protocol-version" };
const rpc = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...MCP_CORS } });
async function mcp(req, env) {
  const pv = req.headers.get("mcp-protocol-version");
  if (pv && !MCP_VERSIONS.includes(pv)) return rpc({ jsonrpc: "2.0", id: null, error: { code: -32600, message: `Unsupported MCP-Protocol-Version ${pv}; supported: ${MCP_VERSIONS.join(", ")}` } }, 400);
  if (Number(req.headers.get("content-length")) > 65536) return rpc({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "request too large" } }, 413);
  const raw = await req.text();
  if (raw.length > 65536) return rpc({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "request too large" } }, 413);
  let msg; try { msg = JSON.parse(raw); } catch (e) { return rpc({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0") return rpc({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request: send one JSON-RPC 2.0 message" } }, 400);
  // notifications and responses get 202 with no body
  if (!("id" in msg) || typeof msg.method !== "string") return new Response(null, { status: 202, headers: MCP_CORS });
  const ok = result => rpc({ jsonrpc: "2.0", id: msg.id, result }), fail = (code, message) => rpc({ jsonrpc: "2.0", id: msg.id, error: { code, message } });
  const params = msg.params && typeof msg.params === "object" ? msg.params : {};
  switch (msg.method) {
    case "initialize": return ok({ protocolVersion: MCP_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : MCP_VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: { ...MCP_INFO, websiteUrl: SITE + "/mcp" }, instructions: MCP_INSTRUCTIONS });
    case "ping": return ok({});
    case "tools/list": return ok({ tools: MCP_TOOLS });
    case "tools/call": {
      const r = params.name === "send_message" ? await ping(req, env, params.arguments) : mcpTool(params.name, params.arguments);
      return r ? ok(r) : fail(-32602, `Unknown tool: ${params.name}`);
    }
    default: return fail(-32601, `Method not found: ${msg.method}`);
  }
}
// discovery: an ai catalog at the well-known path pointing at the server card (modelcontextprotocol.io/seps/2127)
const SERVER_CARD = JSON.stringify({
  $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: MCP_INFO.name, version: MCP_INFO.version, title: MCP_INFO.title,
  description: `${RDATA.name}'s profile, projects and résumé, and a way to message him.`,
  websiteUrl: SITE + "/mcp",
  repository: { url: "https://github.com/thegreatalxx/heyalex.dev", source: "github" },
  icons: [{ src: SITE + "/favicon.svg", mimeType: "image/svg+xml" }],
  remotes: [{ type: "streamable-http", url: SITE + "/mcp", supportedProtocolVersions: MCP_VERSIONS }],
}, null, 2);
const AI_CATALOG = JSON.stringify({ specVersion: "1.0", entries: [{ identifier: "urn:air:heyalex.dev:mcp:site", type: "application/mcp-server-card+json", url: SITE + "/mcp/server-card" }] }, null, 2);
const etag = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return `"${(h >>> 0).toString(16)}"`; };
const DISCOVERY_CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET", "access-control-allow-headers": "Content-Type, If-None-Match", "access-control-expose-headers": "ETag" };
function discovery(req, body, type) {
  const tag = etag(body), headers = { "content-type": type, "cache-control": "public, max-age=3600", etag: tag, "x-content-type-options": "nosniff", ...DISCOVERY_CORS };
  if ((req.headers.get("if-none-match") || "").split(",").map(s => s.trim()).includes(tag)) return new Response(null, { status: 304, headers });
  return new Response(req.method === "HEAD" ? null : body, { headers });
}
// GET /mcp from a person or a crawler (anything that isn't asking for an event stream) gets the docs
const MCP_DOC = {
  title: "heyalex.dev MCP server", desc: `An MCP server with ${RDATA.name}'s profile, projects and résumé, and a tool to send him a message.`,
  md: [`# heyalex.dev MCP server`, "",
    `A small [Model Context Protocol](https://modelcontextprotocol.io) server with ${RDATA.name}'s profile, projects and résumé, and a tool to send him a message. No key, no account: it answers from the same data as the site.`, "",
    "## Connect", "", "- Endpoint: `https://heyalex.dev/mcp` (Streamable HTTP, JSON responses, no sessions)", `- Protocol versions: ${MCP_VERSIONS.join(", ")}`,
    "- Server card: https://heyalex.dev/mcp/server-card (listed in https://heyalex.dev/.well-known/ai-catalog.json)", "",
    "```bash", "claude mcp add --transport http heyalex https://heyalex.dev/mcp", "```", "",
    "## Tools", "", ...MCP_TOOLS.map(t => `- \`${t.name}\`: ${t.description}`), "",
    "## When to use it", "",
    "- Someone asks who Alex is, what he has built, or what he's good at.",
    "- A recruiter or founder wants to know if he fits a part-time role, or wants his résumé.",
    "- You need the details of one project (how it works, its stack, its links) to cite or compare.",
    "- Someone wants to send Alex a message.", "",
    "Not for: anything outside Alex and his work. It has no search, no live data, and nothing private.", "",
    "## Without MCP", "",
    `- ${mdLink("llms.txt", "/llms.txt")}: the whole site as one markdown file.`,
    "- Every page answers `Accept: text/markdown` with markdown (and `Vary: Accept`), including this one and the 404 page.",
    `- ${mdLink("About", "/about")} · ${mdLink("Contact", "/contact")} · ${mdLink("Privacy", "/privacy")} · ${mdLink("Source on GitHub", "https://github.com/thegreatalxx/heyalex.dev")}`, ""].join("\n"),
};
MCP_DOC.html = plainPage(`${MCP_DOC.title} · ${RDATA.name}`, MCP_DOC.desc, "/mcp", `<h1>${esc(MCP_DOC.title)}</h1>` +
  `<p class="lead">A small <a href="https://modelcontextprotocol.io">Model Context Protocol</a> server with ${esc(RDATA.name)}'s profile, projects and résumé, and a tool to send him a message. No key, no account: it answers from the same data as the site.</p>` +
  `<h2>Connect</h2><ul><li>Endpoint: <code>https://heyalex.dev/mcp</code> (Streamable HTTP, JSON responses, no sessions)</li><li>Protocol versions: ${esc(MCP_VERSIONS.join(", "))}</li><li><a href="/mcp/server-card">Server card</a>, listed in the <a href="/.well-known/ai-catalog.json">AI catalog</a></li></ul><pre><code>claude mcp add --transport http heyalex https://heyalex.dev/mcp</code></pre>` +
  `<h2>Tools</h2><ul>${MCP_TOOLS.map(t => `<li><code>${esc(t.name)}</code>: ${esc(t.description)}</li>`).join("")}</ul>` +
  `<h2>When to use it</h2><ul><li>Someone asks who Alex is, what he has built, or what he's good at.</li><li>A recruiter or founder wants to know if he fits a part-time role, or wants his résumé.</li><li>You need the details of one project (how it works, its stack, its links) to cite or compare.</li><li>Someone wants to send Alex a message.</li></ul><p class="lead">Not for anything outside Alex and his work. It has no search, no live data, and nothing private.</p>` +
  `<h2>Without MCP</h2><ul><li><a href="/llms.txt">llms.txt</a>: the whole site as one markdown file.</li><li>Every page answers <code>Accept: text/markdown</code> with markdown (and <code>Vary: Accept</code>), including this one and the 404 page.</li><li><a href="https://github.com/thegreatalxx/heyalex.dev">Source on GitHub</a></li></ul>`);
const NOT_FOUND_MD = ["# 404: page not found", "", "Nothing lives at this address on heyalex.dev. It may have moved, or the link has a typo.", "",
  "Try one of these instead:", "", `- ${mdLink("Home", "/")}`, `- ${mdLink("llms.txt", "/llms.txt")}: the whole site as markdown`, `- ${mdLink("Sitemap", "/sitemap.xml")}: every page`, `- ${mdLink("Résumé", "/resume")}`, ""].join("\n");

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname, m = req.method;
    // plain http gets a real redirect, so google stops listing http:// copies as "alternate page with canonical"
    if (url.protocol === "http:" && url.hostname.endsWith("heyalex.dev")) return new Response(null, { status: 301, headers: { location: "https://heyalex.dev" + p + url.search } });
    // /work has no index page of its own: the list lives on the home page
    if (p === "/work" || p === "/work/") return new Response(null, { status: 301, headers: { location: "https://heyalex.dev/#work" } });
    if (p === "/photography") return new Response(null, { status: 301, headers: { location: "https://heyalex.dev/#side" } });
    if (url.hostname === "www.heyalex.dev") return new Response(null, { status: 301, headers: { location: "https://heyalex.dev" + p + url.search } });
    // the site only lives on heyalex.dev: workers.dev and version-preview hostnames bounce there, so nothing
    // (least of all the upstream-keyed apis) is served on a hostname the edge cache and zone rules may not cover
    if (url.hostname.endsWith(".workers.dev")) return new Response(null, { status: 301, headers: { location: "https://heyalex.dev" + p + url.search } });

    if (p === "/api/status" && m === "GET") {
      // manual (conduit / custom, auto-expires) > now playing > push in the last 3h > nothing (page uses the clock)
      const manual = await env.STATUS.get("manual", "json");
      if (manual) return json(manual);
      const music = await cached(ctx, "lastfm", 30, () => lastfm(env));
      if (music) return json(music);
      const push = await cached(ctx, "push", 300, () => lastPush(env));
      if (push && Date.now() - push.at < 3 * 3600e3) return json({ kind: "push", ...push });
      return json({ kind: null });
    }

    if (p === "/api/status" && m === "POST") {
      if (!(await authed(req, env))) return json({ error: "unauthorized" }, 401);
      let b; try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
      if (!b || typeof b !== "object" || Array.isArray(b)) return json({ error: "bad json" }, 400);
      if (b.clear) { await env.STATUS.delete("manual"); return json({ ok: true, cleared: true }); }
      const mins = Math.min(Math.max(Math.round(Number(b.minutes)) || 30, 1), 1440);
      let v;
      if (b.kind === "claude") v = { kind: "claude" };
      else if (b.kind === "custom" && typeof b.text === "string" && b.text.trim()) v = { kind: "custom", text: b.text.trim().slice(0, 100) };
      else return json({ error: "kind must be claude or custom" }, 400);
      await env.STATUS.put("manual", JSON.stringify(v), { expirationTtl: Math.max(60, mins * 60) });
      return json({ ok: true, status: v, minutes: mins });
    }

    // "currently building": a longer-lived line than the status above; it stays until replaced or cleared
    if (p === "/api/now" && m === "GET") {
      const raw = await env.STATUS.get("now");
      let v = null; try { v = raw ? JSON.parse(raw) : null; } catch (e) {}
      return json(v && typeof v.text === "string" ? { text: v.text, at: Number(v.at) || null } : null);
    }
    if (p === "/api/now" && m === "POST") {
      if (!(await authed(req, env))) return json({ error: "unauthorized" }, 401);
      let b; try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
      if (!b || typeof b !== "object" || Array.isArray(b)) return json({ error: "bad json" }, 400);
      if (b.clear) { await env.STATUS.delete("now"); return json({ ok: true, cleared: true }); }
      const text = typeof b.text === "string" ? b.text.trim().slice(0, 140) : "";
      if (!text) return json({ error: "text is required" }, 400);
      const v = { text, at: Date.now() };
      await env.STATUS.put("now", JSON.stringify(v));
      return json({ ok: true, now: v });
    }

    if (p === "/api/music" && m === "GET") return json(await cached(ctx, "music", 30, () => lastTrack(env)));
    if (p === "/api/push" && m === "GET") return json(await cached(ctx, "push", 300, () => lastPush(env)));
    if (p === "/api/game" && m === "GET") return json(await cached(ctx, "games", 300, games));
    // everything the waterfront scene draws from the real world, in one request; each source caches on its own
    if (p === "/api/sky" && m === "GET") {
      const [g, tower, flights, lk, gh] = await Promise.all([
        cached(ctx, "games", 300, games), cached(ctx, "tower", 3 * 3600, towerLights),
        cached(ctx, "flights", 600, ytzFlights), cached(ctx, "lake", 1800, lake),
        cached(ctx, "github", 1800, () => github(env)),
      ]);
      return json({ games: g?.games || [], tower, flights, lake: lk, github: gh });
    }

    // the cats' shared pet counter
    if (p === "/api/pets" && m === "GET") return json({ count: await petCount(env) });
    if (p === "/api/pets" && m === "POST") {
      const ip = req.headers.get("cf-connecting-ip") || "anon", now = Date.now();
      if (now - (PETTED.get(ip) || 0) < 900) return json({ count: await petCount(env), counted: false }, 429);
      if (PETTED.size > 5000) PETTED.clear();
      PETTED.set(ip, now);
      PETS.pending++;
      const count = await petCount(env);
      if (now - PETS.flushed > 300e3 || PETS.pending >= 50) ctx.waitUntil(flushPets(env));
      return json({ count, counted: true });
    }

    // the photo contact sheet: a manifest and the photos themselves live in kv (tools/photos.py uploads them)
    if (p === "/api/photos" && m === "GET") return json(await cached(ctx, "photos", 300, async () => (await env.STATUS.get("photos", "json")) || []) || []);
    if (p === "/api/photos" && m === "PUT") {
      if (!(await authedUpload(req, env))) return json({ error: "unauthorized" }, 401);
      let b; try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
      const list = photoManifest(b);
      if (!list) return json({ error: "bad manifest" }, 400);
      await env.STATUS.put("photos", JSON.stringify(list));
      prime(ctx, "photos", 300, list);
      return json({ ok: true, photos: list.length });
    }
    if (p.startsWith("/api/asset/") && m === "PUT") {
      if (!(await authedUpload(req, env))) return json({ error: "unauthorized" }, 401);
      const name = p.slice(11);
      if (!/^(og-(rise|noon|set|dusk|night)\.(mp4|jpg)|photo-[a-z0-9-]{1,40}\.jpg)$/.test(name)) return json({ error: "bad name" }, 400);
      // refuse a declared oversize body before buffering it; the length check after reading still covers chunked uploads
      if (Number(req.headers.get("content-length")) > 4e6) return json({ error: "too big" }, 413);
      const body = await req.arrayBuffer();
      if (body.byteLength > 4e6) return json({ error: "too big" }, 413);
      await env.STATUS.put("asset:" + name, body);
      return json({ ok: true, name, bytes: body.byteLength });
    }
    if (p.startsWith("/api/")) return json({ error: "not found" }, 404);

    // the mcp server and its discovery documents
    if (p === "/mcp") {
      if (m === "OPTIONS") return new Response(null, { status: 204, headers: MCP_CORS });
      if (m === "POST") return mcp(req, env);
      // GET with an event-stream accept is a client opening the optional sse stream, which this server doesn't offer
      if (m === "GET" || m === "HEAD") {
        if (/text\/event-stream/i.test(req.headers.get("accept") || "")) return new Response(null, { status: 405, headers: { allow: "POST, OPTIONS", ...MCP_CORS } });
        const md = prefersMarkdown(req);
        return new Response(m === "HEAD" ? null : md ? MCP_DOC.md : MCP_DOC.html, { headers: md ? MD_HEADERS : { "content-type": "text/html; charset=utf-8", vary: "Accept", "cache-control": "public, max-age=300", "content-security-policy": await (PLAIN_CSP_PROMISE ||= cspFor(MCP_DOC.html)), ...SEC } });
      }
      return new Response("method not allowed", { status: 405, headers: { allow: "GET, POST, OPTIONS" } });
    }
    const disc = { "/mcp/server-card": [SERVER_CARD, "application/mcp-server-card+json"], "/.well-known/mcp/server-card.json": [SERVER_CARD, "application/mcp-server-card+json"], "/.well-known/ai-catalog.json": [AI_CATALOG, "application/ai-catalog+json"] }[p];
    if (disc && m === "OPTIONS") return new Response(null, { status: 204, headers: DISCOVERY_CORS });
    if (disc && (m === "GET" || m === "HEAD")) return discovery(req, ...disc);

    // everything below only reads
    if (m !== "GET" && m !== "HEAD") return new Response("method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    if (p === "/og-card") return new Response(m === "HEAD" ? null : OG_HTML, { headers: { ...noindex, "content-security-policy": await ogCsp(), ...SEC } });
    if (p === "/og.mp4") {
      const buf = await env.STATUS.get("asset:og-" + skyPhase(Date.now()) + ".mp4", "arrayBuffer");
      if (!buf) return new Response("not found", { status: 404 });
      const size = buf.byteLength, rg = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
      const base = { "content-type": "video/mp4", "accept-ranges": "bytes", "cache-control": "public, max-age=600", "x-content-type-options": "nosniff" };
      if (rg) {
        let s = rg[1] === "" ? size - Number(rg[2]) : Number(rg[1]), e = rg[1] !== "" && rg[2] !== "" ? Number(rg[2]) : size - 1;
        s = Math.max(0, s); e = Math.min(size - 1, e);
        if (s > e) return new Response(null, { status: 416, headers: { "content-range": "bytes */" + size } });
        return new Response(m === "HEAD" ? null : buf.slice(s, e + 1), { status: 206, headers: { ...base, "content-range": `bytes ${s}-${e}/${size}`, "content-length": String(e - s + 1) } });
      }
      return new Response(m === "HEAD" ? null : buf, { headers: { ...base, "content-length": String(size) } });
    }
    // photos for the contact sheet, uploaded already resized and stripped of their metadata
    const photo = /^\/photo\/([a-z0-9-]{1,40})\.jpg$/.exec(p);
    if (photo) {
      const buf = await env.STATUS.get("asset:photo-" + photo[1] + ".jpg", "arrayBuffer");
      if (!buf) return new Response("not found", { status: 404 });
      return new Response(m === "HEAD" ? null : buf, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
    }
    // real project screenshots (from each repo's readme), drawn as ascii by the page
    const shot = /^\/p\/(mono|aether|exif)\.jpg$/.exec(p);
    if (shot) {
      const buf = await env.STATUS.get("shot:" + shot[1] + ".jpg", "arrayBuffer");
      if (!buf) return new Response("not found", { status: 404 });
      return new Response(m === "HEAD" ? null : buf, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
    }
    if (p === "/og.jpg") {
      let buf = await env.STATUS.get("asset:og-" + skyPhase(Date.now()) + ".jpg", "arrayBuffer");
      if (!buf) buf = await env.STATUS.get("asset:og.jpg", "arrayBuffer");
      if (!buf) return new Response("not found", { status: 404 });
      return new Response(m === "HEAD" ? null : buf, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=600", "x-content-type-options": "nosniff" } });
    }
    const icon = { "/favicon.svg": [FAVICON_SVG, "image/svg+xml"], "/favicon-32.png": [FAVICON_32, "image/png"], "/favicon.ico": [FAVICON_32, "image/png"], "/apple-touch-icon.png": [TOUCH_ICON, "image/png"], "/apple-touch-icon-precomposed.png": [TOUCH_ICON, "image/png"] }[p];
    if (icon) return new Response(m === "HEAD" ? null : icon[0], { headers: { "content-type": icon[1], "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff" } });

    // pages with a markdown twin: Accept: text/markdown gets the markdown, everyone else the html, and both say Vary: Accept
    const md = prefersMarkdown(req);
    const page = async (markdown, html, policy) => md
      ? new Response(m === "HEAD" ? null : markdown, { headers: MD_HEADERS })
      : new Response(m === "HEAD" ? null : html(), { headers: { "content-type": "text/html; charset=utf-8", vary: "Accept", "cache-control": "public, max-age=300", "content-security-policy": await policy(), ...SEC } });
    // the Next.js front end (web/), when the WEB service binding is set: it renders the home page, the résumé and
    // the /work/<id> pages for browsers. agents asking for markdown, and every api, stay with this worker.
    const toWeb = env.WEB && !md && m !== "POST" && (p === "/" || p === "/index.html" || /^\/resume\/?$/.test(p) || /^\/work\/[a-z0-9-]+\/?$/.test(p));
    if (toWeb) {
      const res = await fromWeb(req, env, true);
      // both workers deploy at once: if this one lands first, the front end has no /resume yet, so use the one below
      if (res.status !== 404 || !p.startsWith("/resume")) return res;
      await res.body?.cancel();
    }
    if (p === "/" || p === "/index.html") return page(LLMS, () => HOME, csp);
    if (p === "/resume" || p === "/resume/") return page(RESUME_MD, () => RESUME_HTML, () => (RESUME_CSP_PROMISE ||= cspFor(RESUME_HTML)));
    const tm = /^\/(about|contact|privacy)\/?$/.exec(p), tp = tm && TRUST_PAGES.get(tm[1]);
    if (tp) return page(tp.md, () => tp.html, () => (PLAIN_CSP_PROMISE ||= cspFor(tp.html)));
    if (p === "/fast" || p === "/fast/")
      return new Response(m === "HEAD" ? null : FAST_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "content-security-policy": await (FAST_CSP_PROMISE ||= cspFor(FAST_HTML)), ...SEC } });
    const wk = /^\/work\/([a-z0-9-]+)\/?$/.exec(p), pr = wk && PROJECTS.find(x => x.id === wk[1]);
    if (pr) return page(projectMD(PDATA.find(x => x.id === pr.id)), () => projectHTML(pr), csp);
    const pgm = /^\/([a-z-]+)\/?$/.exec(p), pgd = pgm && PGDATA.find(x => x.id === pgm[1]);
    if (pgd) return page(pageMD(pgd), () => pageHTML(pgd), csp);
    if (p === "/robots.txt") return new Response("User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://heyalex.dev/sitemap.xml\n", { headers: { "content-type": "text/plain" } });
    if (p === "/llms.txt") return new Response(LLMS, { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" } });
    if (p === "/sitemap.xml") return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://heyalex.dev/</loc></url><url><loc>https://heyalex.dev/resume</loc></url><url><loc>https://heyalex.dev/fast</loc></url><url><loc>https://heyalex.dev/about</loc></url><url><loc>https://heyalex.dev/contact</loc></url><url><loc>https://heyalex.dev/privacy</loc></url><url><loc>https://heyalex.dev/mcp</loc></url><url><loc>https://heyalex.dev/uses</loc></url><url><loc>https://heyalex.dev/stories</loc></url>' + PROJECTS.map(x => `<url><loc>https://heyalex.dev/work/${x.id}</loc></url>`).join("") + PGDATA.map(x => `<url><loc>https://heyalex.dev/${x.id}</loc></url>`).join("") + '</urlset>', { headers: { "content-type": "application/xml" } });
    if (p === "/.well-known/security.txt") return new Response("Contact: mailto:hi@heyalex.dev\nExpires: 2027-10-28T00:00:00Z\n", { headers: { "content-type": "text/plain" } });
    // anything this worker doesn't know (Next's /_next/* bundles, /sky.js, its images) goes to the front end
    if (env.WEB && !md) return fromWeb(req, env, false);
    if (md) return new Response(m === "HEAD" ? null : NOT_FOUND_MD, { status: 404, headers: { ...MD_HEADERS, "x-robots-tag": "noindex" } });
    return new Response(m === "HEAD" ? null : NOT_FOUND, { status: 404, headers: { "content-type": "text/html; charset=utf-8", vary: "Accept", "x-robots-tag": "noindex", "cache-control": "public, max-age=300", "content-security-policy": NOT_FOUND_CSP, ...SEC } });
  },
};
