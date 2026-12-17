import type { HeroConfig } from "@/config/types";
import generated from "@/config/heyalex.generated.json";
import { socialsConfig } from "@/config/socials";
import { footerClientConfig } from "@/config/site-client";

const email = socialsConfig.find((s) => s.action === "mailto" && s.href)?.href;

export const heroConfig: HeroConfig = {
  greeting: "Alex",
  waveEmoji: "👋",
  headlineBefore: "I build",
  highlightedPhrases: ["software, apps and little machines", "public"],
  headlineAfter: ".",
  // From the résumé data in src/index.html, so it never drifts from /resume.
  description: `${generated.resume.looking}. ${generated.resume.availability}`,
  descriptionHighlight: "",
  nowLabel: "Currently:",
  // the same subject as the footer's email link, so both land in one thread
  cta: email
    ? {
        label: `Email ${email.replace("mailto:", "")}`,
        href: `${email}?subject=${encodeURIComponent(footerClientConfig.emailSubject)}`,
      }
    : undefined,
};
