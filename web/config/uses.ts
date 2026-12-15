/* /uses: only what's confirmed. Add a line when it's true, never a guess. */
export const usesConfig = {
  title: "Uses",
  description: "The hardware, tools and AI agents Alex builds with.",
  intro: "What I build with. Short on purpose: it only lists what I actually use.",
  groups: [
    {
      title: "Hardware",
      items: [
        { name: "MacBook Air", note: "everything, terminal-first" },
        { name: "iPhone", note: "testing the Swift apps" },
      ],
    },
    {
      title: "AI agents",
      items: [
        { name: "Claude Code", note: "most of my agent hours" },
        { name: "Codex", note: "the rest" },
      ],
    },
  ],
  footnote: { label: "Agent split from my ashy profile", href: "https://ashyftw.pages.dev/u/alex" },
} as const;
