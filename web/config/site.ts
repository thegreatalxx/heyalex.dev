import {
  bannerClientConfig,
  footerClientConfig,
  personalClientConfig,
  siteUrl,
} from "@/config/site-client";
import { socialsConfig } from "@/config/socials";
import type {
  AboutGreetings,
  AboutItem,
  FooterConfig,
  PortfolioConfig,
} from "@/config/types";
import SoloLearnIcon from "@/public/sololearn-icon";
import BrandNextjs from "@/public/stacks/nextjs";
import X from "@/public/x-icon";
import { BookmarkCheckIcon } from "@/components/shared/site-icons";
import { FaYoutube } from "react-icons/fa";

export const aboutGreetings: AboutGreetings = {
  morning: "Good morning!",
  afternoon: "Good afternoon!",
  evening: "Good evening!",
};

export const aboutItems: AboutItem[] = [
  {
    id: "build",
    lead: "I'm Alex. I build AI tools, native Apple apps,",
    illustration: "browser",
    body: "and small hardware that talks to AI agents.",
  },
  {
    id: "share",
    lead: "I build in public as TheAlxLabs,",
    illustration: "notebook",
    body: "which means my bugs are public too.",
  },
  {
    id: "learn",
    lead: "Right now I'm learning ESP32 firmware, Whisper, and MCP servers,",
    illustration: "plane",
    body: "and I like shipping more than planning.",
  },
  {
    id: "chess",
    lead: "Away from the keyboard,",
    illustration: "knight",
    body: "I like chess.",
  },
];

export const footerConfig: FooterConfig = footerClientConfig;


export const siteConfig: PortfolioConfig = {
  meta: {
    url: siteUrl,
    title: "Alexander Wondwossen | AI tools, Apple apps, hardware",
    titleTemplate: "%s | Alexander Wondwossen",
    shortTitle: "Alexander Wondwossen",
    description:
      "Alex builds AI tools, native Apple apps, and small hardware that talks to AI agents, from Toronto. Building in public as TheAlxLabs.",
    keywords: [
      "Alexander Wondwossen",
      "Alex",
      "TheAlxLabs",
      "AI tools",
      "Swift",
      "SwiftUI",
      "ESP32",
      "MCP servers",
      "Toronto",
    ],
    authors: [{ name: "Alexander Wondwossen", url: siteUrl }],
    creator: "Alexander Wondwossen",
    publisher: "Alexander Wondwossen",
    classification: "Portfolio",
    category: "technology",
    locale: "en_CA",
    ogImage: {
      url: "/og.jpg",
      width: 1200,
      height: 630,
      alt: "An ASCII Toronto skyline over the lake at dusk, with the name Alexander Wondwossen",
    },
    twitterCreator: "@thealxlabs",
    icon: "/favicon.svg",
    appleIcon: "/apple-touch-icon.png",
    googleVerification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? "",
    manifest: {
      name: "Alexander Wondwossen",
      short_name: "Alex",
      description: "AI tools, native Apple apps, and small hardware. Toronto.",
      start_url: "/",
      display: "standalone",
      background_color: "#07080e",
      theme_color: "#07080e",
      icons: [
        { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
        { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    robots: {
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
      sitemap: `${siteUrl}/sitemap.xml`,
    },
    sitemap: [
      { url: siteUrl, changeFrequency: "weekly", priority: 1 },
      { url: `${siteUrl}/resume`, changeFrequency: "monthly", priority: 0.8 },
      { url: `${siteUrl}/uses`, changeFrequency: "monthly", priority: 0.5 },
      { url: `${siteUrl}/stories`, changeFrequency: "monthly", priority: 0.6 },
    ],
  },
  personal: personalClientConfig,
  sectionOrder: [
    "about",
    "projects",
    "skills",
    "github",
    "socials",
    "testimonials",
    "bookshelf",
    "bookmarks",
    "certifications",
    "components",
    "insights",
    "sponsors",
  ],
  /* Testimonials, books, bookmarks, certifications and sponsors stay off until
     there is real content for them: no placeholder reviews or made-up lists. */
  sectionFlags: {
    socials: true,
    skills: true,
    components: false,
    about: true,
    testimonials: false,
    projects: true,
    bookmarks: false,
    bookshelf: false,
    certifications: false,
    insights: false,
    sponsors: false,
    experience: false,
    services: false,
    workflow: false,
    github: true,
    contact: false,
  },
  banner: bannerClientConfig,
  about: {
    title: "Hi there!",
    body: aboutItems.map(({ lead, body }) => `${lead} ${body}`).join(" "),
  },
  services: {
    title: "What I build best",
    items: [
      "Founder-led SaaS MVPs with auth, onboarding, payments, dashboards, and admin tools.",
      "Internal tools and back-office workflows that need clear roles, clean data models, and fast delivery.",
      "Next.js products that need one strong feature shipped or a messy flow rebuilt without overengineering.",
    ],
  },
  workflow: {
    title: "How I run a project",
    items: [
      {
        label: "Scope",
        description:
          "We agree on one core workflow, fixed deliverables, and what is explicitly out of scope.",
        icon: "scope",
      },
      {
        label: "Communication",
        description:
          "You get short async updates, working demos, and clear blockers instead of vague progress.",
        icon: "communication",
      },
      {
        label: "Handoff",
        description:
          "I ship clean code, deployment support, and next-step recommendations after the first release.",
        icon: "handoff",
      },
    ],
  },
  contact: {
    title: "Follow the build, not just the launch",
    description:
      "On X, I share product progress, technical decisions, failed ideas, and the lessons that only appear after shipping.",
    pricing: [
      {
        label: "Minimum engagement",
        value: "$700",
        note: "A good fit for smaller scoped builds, feature sprints, or setup work.",
      },
      {
        label: "Typical MVP range",
        value: "$2.5k-$5k",
        note: "Most founder MVP builds land here once scope, integrations, and handoff are clear.",
      },
      {
        label: "How pricing works",
        value: "Final quote depends on scope",
        note: "Complex workflows, billing, roles, and admin tooling push projects higher.",
      },
    ],
    pricingRange: {
      minPrice: 700,
      maxPrice: 5000,
      currency: "USD",
    },
    channels: socialsConfig.filter((item) =>
      ["email", "x", "discord"].includes(item.id),
    ),
  },
  bookmarks: {
    title: "Bookmarks",

    items: [
      {
        id: "1",
        url: "https://x.com/thedankoe/status/2014022520513634718",
        title: "The future of work when work is meaningless",
        domain: "x.com",
        icon: X,
      },
      {
        id: "2",
        url: "https://youtu.be/xwbI8VOsDTo?si=bSU7AkTOZJt-esFd",
        title: "Power Of Words | Mohammed Qathani",
        domain: "youtube.com",
        icon: FaYoutube,
      },
      {
        id: "3",
        url: "https://x.com/thedankoe/status/2010751592346030461",
        title: "How To Fix Your Life In 1 Day",

        domain: "x.com",
        icon: X,
      },
      {
        id: "4",
        url: "https://www.youtube.com/watch?v=fq0txiTIiFM&list=PPSV",
        title: "All of Computer Science in 10 Real Projects",
        domain: "youtube.com",
        icon: FaYoutube,
      },
      {
        id: "5",
        url: "https://x.com/digiii/status/2015009789546262984",
        title: "Nothing matters, head for the mountains",
        domain: "x.com",
        icon: X,
      },
      {
        id: "6",
        url: "https://x.com/dwarkesh_sp/status/2022357801276690455",
        title: "Dario's Interview",
        domain: "x.com",
        icon: X,
      },
      {
        id: "7",
        url: "https://youtu.be/aStHTTPxlis?si=VoWpllxMa1Ihphro",
        title: "How Elon Works",
        domain: "youtube.com",
        icon: FaYoutube,
      },
      {
        id: "8",
        url: "https://arxiv.org/abs/1706.03762",
        title: "Attention Is All You Need",
        domain: "arxiv.org",
        icon: BookmarkCheckIcon,
      },
    ],
  },
  certifications: {
    title: "Certificates",
    items: [
      {
        id: "certificate-1",
        url: "https://nextjs.org/learn/certificate?course=react-foundations&user=45793&certId=react-foundations-45793-1771918035299",
        title: "React Foundations",
        domain: "nextjs.org",
        date: "2025",
        icon: BrandNextjs,
      },
      {
        id: "certificate-2",
        url: "https://www.sololearn.com/certificates/CC-N1JK4PWH",
        title: "Web Development",
        domain: "sololearn.com",
        date: "2024",
        icon: SoloLearnIcon,
      },
      {
        id: "certificate-3",
        url: "https://nextjs.org/learn/certificate?course=dashboard-app&user=45793&certId=dashboard-app-45793-1771919744029",
        title: "App Router",
        domain: "nextjs.org",
        date: "2025",
        icon: BrandNextjs,
      },
      {
        id: "certificate-4",
        url: "https://www.sololearn.com/certificates/CC-FSTNML8K",
        title: "Introduction to CSS",
        domain: "sololearn.com",
        date: "2024",
        icon: SoloLearnIcon,
      },
      {
        id: "certificate-5",
        url: "https://www.sololearn.com/certificates/CC-ATHOEG0Y",
        title: "Introduction to C#",
        domain: "sololearn.com",
        date: "2024",
        icon: SoloLearnIcon,
      },
      {
        id: "certificate-6",
        url: "https://www.sololearn.com/certificates/CC-I0LF0CGS",
        title: "JavaScript Intermediate",
        domain: "sololearn.com",
        date: "2024",
        icon: SoloLearnIcon,
      },
    ],
  },
};
