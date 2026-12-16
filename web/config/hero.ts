import type { HeroConfig } from "@/config/types";
import generated from "@/config/heyalex.generated.json";
import { socialsConfig } from "@/config/socials";

const email = socialsConfig.find((s) => s.action === "mailto" && s.href)?.href;

export const heroConfig: HeroConfig = {
  greeting: "Alex",
  waveEmoji: "👋",
  headlineBefore: "I build",
  highlightedPhrases: ["software, apps and little machines", "public"],
  headlineAfter: ".",
  // From the résumé data in src/index.html, so it never drifts from /resume.
  description: `${generated.resume.looking}.`,
  descriptionHighlight: "",
  nowLabel: "Currently:",
  cta: email ? { label: `Email ${email.replace("mailto:", "")}`, href: email } : undefined,
};
