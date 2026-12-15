# heyalex.dev front end (Next.js)

The browser version of heyalex.dev: the live Toronto ASCII skyline on top, then
the framed layout from [Aditya Ojha's portfolio](https://github.com/AdityaKodez/adityaojha)
(MIT, used with permission; see `LICENSE`), filled with Alex's data.

The main worker in `../src/worker.js` still owns the domain and every API
(`/api/*`, `/mcp`, `/llms.txt`, `/resume`, `/sitemap.xml`, photos, link
previews). It forwards only the home page, `/work/<id>` pages and this app's own
files here, and only once the `WEB` service binding exists. Agents asking for
markdown still get it from the main worker.

## Where things come from

| What | Where |
|---|---|
| Projects, résumé, pages | `../src/index.html`, copied by `scripts/sync-heyalex-data.mjs` on every `dev` and `build` |
| Skyline | `public/sky.js`, the drawing code lifted unchanged from `../src/index.html`; mounted by `components/landing/toronto-skyline.tsx` |
| Hero, about, stack, socials | `config/hero.ts`, `config/site.ts`, `config/skills.ts`, `config/socials.ts` |
| Which sections show | `sectionFlags` in `config/site.ts` |

Testimonials, books, bookmarks, certifications and sponsors are switched off and
empty. Turn one on only with real content.

No analytics: Vercel Analytics, PostHog and the Talvess tracker were removed.

## Run it locally

```sh
# terminal 1, repo root: the main worker, for the APIs the skyline calls
npx wrangler dev --port 8787 --local-upstream localhost:8787

# terminal 2
cd web
npm ci
HX_API_ORIGIN=http://127.0.0.1:8787 npm run dev
```

Open http://localhost:3000. `HX_API_ORIGIN` makes Next forward `/api/*` and the
other worker paths to terminal 1. The GitHub star count needs `GITHUB_TOKEN`.

To run it the way Cloudflare will (Next on workerd behind the main worker):

```sh
cd web && npm run cf:build && npx wrangler dev --port 8788 --inspector-port 9231
# repo root, with the WEB binding below added to a copy of wrangler.toml:
npx wrangler dev -c wrangler.local.toml --port 8787 --local-upstream localhost:8787
```

## Deploy

1. `cd web && npm run cf:deploy`. This creates the `heyalex-web` worker. It has
   no route, no workers.dev URL and no preview URLs, so nothing is public yet.
2. Add the binding to `../wrangler.toml`:

   ```toml
   [[services]]
   binding = "WEB"
   service = "heyalex-web"
   ```

3. `npx wrangler deploy` from the repo root. heyalex.dev now serves the Next
   front end. To roll back, remove the binding and deploy again.

## Tests

`npm test` here checks the project list matches `../src/index.html`. The
worker's own tests (`npm test` at the repo root) cover the forwarding.
