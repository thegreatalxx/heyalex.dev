import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/* Every page is prerendered at build time, and its content only changes when
   you deploy (it comes from src/index.html), so serve the prerendered pages
   from Workers static assets. OpenNext's default cache stores nothing: every
   visit would re-render the page in the worker and call the GitHub API again.
   This cache is read-only, so pages must not use ISR (no `revalidate`). */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
