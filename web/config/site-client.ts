import type {
  FooterConfig,
  PersonalInfo,
  PortfolioConfig,
} from "@/config/types";

export const siteUrl = "https://heyalex.dev";

export const personalClientConfig: PersonalInfo = {
  fullName: "Alexander Wondwossen",
  firstName: "Alex",
  avatar: {
    src: "/favicon.svg",
    alt: "The CN Tower at night",
    fallback: "AW",
  },
  location: {
    label: "Toronto, Canada",
    timeZone: "America/Toronto",
  },
  githubUsername: "thegreatalxx",
};

export const bannerClientConfig: PortfolioConfig["banner"] = {
  imageSrc: "/images/profile-banner-cutout.webp",
  imageAlt: "Paper cutouts of a keyboard, notebook, paper plane, and coffee cup",
  openSourceUrl: "https://github.com/thegreatalxx/heyalex.dev",
  openSourceTooltip: "This project is open source!",
  themeToggleLabel: "Toggle theme",
  themeShortcut: "D",
  themeTooltip: "Toggle theme",
  switchAudioSrc: "/switch.mp3",
};

export const footerClientConfig: FooterConfig = {
  quote: "I like shipping more than planning.",
  attribution: "Alex",
  credit: "Layout adapted from Aditya Ojha's portfolio (MIT).",
  contactLine: "Say hi:",
  wordmark: "heyalex",
  columns: { site: "Site", work: "Work", elsewhere: "Elsewhere", agents: "For agents" },
  agentLinks: [
    { label: "llms.txt", href: "/llms.txt" },
    { label: "MCP server", href: "/mcp" },
    { label: "Résumé (text)", href: "/resume" },
  ],
  moreLinks: [
    { label: "About", href: "/about" },
    { label: "Business", href: "/business" },
    { label: "fast", href: "/fast" },
    { label: "Contact", href: "/contact" },
    { label: "Privacy", href: "/privacy" },
  ],
  emailSubject: "Part-time role",
  source: { label: "Source on GitHub", href: "https://github.com/thegreatalxx/heyalex.dev" },
  artwork: {
    src: "/images/footer-garden-strip.webp",
    width: 1264,
    height: 600,
  },
};
