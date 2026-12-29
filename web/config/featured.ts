/* The projects shown big, with a picture, above the list on the home page.
   `fact` is one true line of proof. Never a guess, never a made-up number. */
export const featuredConfig = {
  title: "Work",
  moreTitle: "More work",
  storiesPrompt: "What went wrong, and how I fixed it:",
  storiesLabel: "build stories",
  projects: [
    { id: "no-context", fact: "Four free Mac apps, all online" },
    { id: "conduit", fact: "Started at the Wajo GSD hackathon, October 2026" },
    { id: "kept", fact: "Built. Not launched yet" },
  ],
} as const;
