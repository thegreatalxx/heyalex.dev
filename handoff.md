# Handoff: heyalex.dev Next front end (branch `main-r5puz3`)

Delete this file before merging. Nothing here is deployed: production still runs the
old single-page worker until the `WEB` binding is added (see `web/README.md`).

## Where things stand

- `web/` is the Next.js 16 front end (from AdityaKodez/adityaojha, MIT, with the owner's OK),
  built for Cloudflare with OpenNext into a worker called `heyalex-web`.
- The main worker (`src/worker.js`) keeps the domain and every API, and hands `/`,
  `/work/<id>` and unknown paths to `env.WEB` only when that binding exists.
- Done and verified in this round ("fix everything" after the palette audit):
  - Tap targets: every control is 44px on phones / 24px on desktop (only the hidden skip link is smaller).
  - Focus rings visible everywhere (Tailwind v4 `outline-hidden` also kills outlines; fixed with `outline-solid`/rings).
  - "Toronto" said once near the top; browser bar colour follows the sky (`components/shared/theme-color-sync.tsx`).
  - Hero eases in on scroll (CSS scroll-driven, same stagger as the old site); reduced motion shows it at once.
  - GitHub contributions: fetched at build with `GITHUB_TOKEN`, section and rail entry hidden when unavailable.
  - OpenNext uses the static-assets cache (the default "dummy" cache re-rendered every request).
  - `react-haptic` removed (it added an unlabeled focusable checkbox); `lib/use-haptic.ts` replaces it.
  - Strict CSP on the Next pages: `fromWeb()` in `src/worker.js` hashes each page's inline scripts in place of
    Next's `'unsafe-inline'`, sets the site's `SEC` headers, adds `Vary: Accept`, drops `x-powered-by`.
    Test: "Next front end (WEB binding)" in `test/worker.test.mjs`.
  - Cloudflare Web Analytics on the Next pages (token synced from `src/index.html` by `web/scripts/sync-heyalex-data.mjs`).
- Checks: root `npm test` 35/35, `web` `npm test` 2/2, `tsc` and `eslint` clean, browser run through
  main worker + `WEB`: zero CSP violations on `/`, all 7 project pages, 404s, command palette.

## Fixed after the first push: project links and the skyline on Back

- Clicking a project row changed the URL but kept the home page. Cause: `web/public/sky.js` still had
  the old single-page site's router, which cancelled clicks on `/work/` links and pushed the URL itself.
  Removed; `web/tests/sky.test.ts` fails if it comes back. It also reset the home title to the old format.
- Going Back to home left a blank skyline (the script runs once per tab). The skyline markup is now an
  HTML string React doesn't own; `skyline-loader.tsx` keeps the live nodes while you're on another page and
  puts them back, and `sky.js` sleeps while its canvas is off the page (`__hxSkyWake` restarts it).
- Verified through main worker + `WEB`: click Kept/Mono/Architect, Back, project page -> `/#projects`,
  landing on a project page first; skyline drawn and clock live each time, no page errors.
- Still to re-run on the final build: the CSP-violation pass (`/`, 7 project pages, 404s, palette).

## Run it end to end locally

```sh
# terminal 1 (web/): build and serve the Next worker
env -u HX_API_ORIGIN npm run cf:build && npx opennextjs-cloudflare preview --port 8788
# terminal 2 (repo root): the main worker with the WEB binding
cp wrangler.toml wrangler.e2e.local.toml && printf '\n[[services]]\nbinding = "WEB"\nservice = "heyalex-web"\n' >> wrangler.e2e.local.toml
npx wrangler dev -c wrangler.e2e.local.toml --port 8789 --local-upstream localhost:8789
# open http://127.0.0.1:8789
```

## Not done / needs Alex

- Deploying (`cd web && npm run cf:deploy`, then the `WEB` binding in `wrangler.toml`, then `npx wrangler deploy`).
- About 60 files copied from Aditya's repo aren't used by any page (his component library, Discord card,
  visitor counter, Diwali scene...). Kept because "keep most" was chosen; safe to delete in a cleanup.
