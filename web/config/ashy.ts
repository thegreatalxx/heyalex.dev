/* Live ashy embeds (ashyftw.pages.dev/embeds) on the home page. Each card is
   ashy's own iframe: it animates, refreshes itself and has its own range picker. */
export const ashyConfig = {
  handle: "alex",
  origin: "https://ashyftw.pages.dev",
  theme: "dark",
  accent: "2f6bff",
  title: "Tokens burned",
  intro: "Every token my coding agents burn, live from ashy.",
  cards: [
    { id: "cumulative", range: "month", label: "Cumulative token burn" },
    { id: "calendar", range: "year", label: "Burn calendar for the last year" },
    { id: "models", range: "all", label: "Top models by tokens" },
    { id: "sources", range: "month", label: "Claude Code versus Codex" },
  ],
} as const;

export function ashyEmbedUrl(card: (typeof ashyConfig.cards)[number]) {
  const q = new URLSearchParams({ theme: ashyConfig.theme, accent: ashyConfig.accent, range: card.range });
  return `${ashyConfig.origin}/embed/${encodeURIComponent(ashyConfig.handle)}/${card.id}?${q}`;
}

export const ashyProfileUrl = `${ashyConfig.origin}/u/${encodeURIComponent(ashyConfig.handle)}`;
