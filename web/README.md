# heyalex.dev front end (Next.js)

The browser version of heyalex.dev: the live Toronto ASCII skyline on top, then
the framed layout from [Aditya Ojha's portfolio](https://github.com/AdityaKodez/adityaojha)
(MIT, used with permission; see `LICENSE`), filled with Alex's data.

The main worker in `../src/worker.js` still owns the domain and every API
(`/api/*`, `/mcp`, `/llms.txt`, `/sitemap.xml`, photos, link previews). It
forwards only the home page, `/resume`, `/work/<id>` pages and this app's own
files here, and only once the `WEB` service binding exists. Agents asking for
markdown still get it from the main worker.

## Where things come from

| What | Where |
|---|---|
| Projects, résumé, pages | `../src/index.html`, copied by `scripts/sync-heyalex-data.mjs` on every `dev` and `build` |
| Résumé PDF | `public/alexander-wondwossen-resume.pdf`, drawn by `scripts/build-resume-pdf.mjs` on every `dev` and `build`, so it isn't committed |
| Skyline | `public/sky.js`, the drawing code from `../src/index.html` without that page's own router (Next does the routing; `tests/sky.test.ts` checks); mounted by `components/landing/toronto-skyline.tsx` |
| Hero, about, stack, socials | `config/hero.ts`, `config/site.ts`, `config/skills.ts`, `config/socials.ts` |
| Which sections show | `sectionFlags` in `config/site.ts` |

Testimonials, books, bookmarks, certifications and sponsors are switched off and
empty. Turn one on only with real content.

Analytics: only Cloudflare Web Analytics, with the token from the beacon tag in
`../src/index.html` (synced like the data above), in production builds.
Vercel Analytics, PostHog and the Talvess tracker were removed.

Security headers: the main worker re-sends everything this app serves with the
same headers as the rest of the site (`SEC` in `../src/worker.js`) and swaps the
`'unsafe-inline'` in `script-src` for the hashes of each page's inline scripts,
so the strict CSP in the root README holds for these pages too. Keep the
headers in `next.config.ts` in step with it.

## Run it locally

```sh
# terminal 1, repo root: the main worker, for the APIs the skyline calls
npx wrangler dev --ip 127.0.0.1 --port 8787 --local-upstream localhost:8787

# terminal 2
cd web
npm ci
HX_API_ORIGIN=http://127.0.0.1:8787 npm run dev
```

Open http://localhost:3000. `HX_API_ORIGIN` makes Next forward `/api/*` and the
other worker paths to terminal 1. Pass it inline like this, never export it in a
shell you deploy from: it is read when the app is built. `--ip 127.0.0.1` makes
wrangler listen on the address Next forwards to; outside Windows its default is
`localhost`.

The GitHub contributions section only appears when `GITHUB_TOKEN` (a token
that can read public contributions) is set while the app builds, in
`web/.env.local` or the shell. Without it, or if GitHub fails, the section and
its side-rail entry are left out. The star count in the header needs no token;
the browser fetches it.

To run it the way Cloudflare will (Next on workerd behind the main worker):

```sh
cd web && npm run cf:build && npx opennextjs-cloudflare preview --port 8788 --inspector-port 9231
# repo root (wrangler.toml's WEB binding finds the preview above):
npx wrangler dev --ip 127.0.0.1 --port 8787 --local-upstream localhost:8787
```

## How pages are served

Every page is prerendered when you build, and `open-next.config.ts` serves those
prerendered pages from Workers static assets. Nothing re-renders per visit, so a
change (including new GitHub activity) shows up when you deploy again. There is
no ISR: the static-assets cache is read-only, so don't add `revalidate`.

## Deploy

A push to `main` deploys both workers through Cloudflare Workers Builds:
`heyalex-web` builds from `web/` (`npm run cf:build`, then
`npx opennextjs-cloudflare deploy`), and `heyalex` runs `npx wrangler deploy`
from the root. Other branches don't build. To deploy by hand instead:

1. `cd web && npm run cf:deploy`. This creates or updates the `heyalex-web`
   worker. It has no route, no workers.dev URL and no preview URLs.
2. `npx wrangler deploy` from the repo root. `../wrangler.toml` binds `WEB` to
   `heyalex-web`, so heyalex.dev serves the Next front end. Deploy `heyalex-web`
   first: the main worker can't deploy while the service it binds to is missing.
   To roll back, remove the `[[services]]` block and deploy again.

## Tests

`npm test` here checks the project list matches `../src/index.html`. The
worker's own tests (`npm test` at the repo root) cover the forwarding.
