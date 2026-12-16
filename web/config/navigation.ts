import type { SiteNavigationItem } from "@/config/types";

export const navigationConfig = {
  label: "Site navigation",
  menu: "Menu",
  close: "Close navigation",
  search: "Open command palette",
  backToTop: "Back to top",
  githubLabel: "View source on GitHub (opens in a new tab)",
  openToWork: { label: "open to work", href: "/resume" },
};

export const navigationItems: SiteNavigationItem[] = [
  { id: "home", label: "Home", href: "/", icon: "home", order: 0 },
  { id: "work", label: "Work", href: "/#projects", icon: "work", order: 1 },
  { id: "resume", label: "Résumé", href: "/resume", icon: "resume", order: 2, fullPage: true },
  { id: "uses", label: "Uses", href: "/uses", icon: "uses", order: 3 },
];
