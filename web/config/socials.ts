import type { SocialLink } from "@/config/types";

export const socialSectionConfig = {
  title: "Socials",
};

export const socialsConfig: SocialLink[] = [
  {
    id: "github",
    platform: "GitHub",
    handle: "@thegreatalxx",
    href: "https://github.com/thegreatalxx",
    icon: "github",
    action: "external",
    order: 1,
    enabled: true,
  },
  {
    id: "x",
    platform: "X",
    handle: "@thealxlabs",
    href: "https://x.com/thealxlabs",
    icon: "x",
    action: "external",
    tooltipDefault: "Message on X",
    order: 2,
    enabled: true,
  },
  {
    id: "instagram",
    platform: "Instagram",
    handle: "@thealxlabs",
    href: "https://www.instagram.com/thealxlabs",
    icon: "instagram",
    action: "external",
    order: 2.5,
    enabled: true,
  },
  {
    id: "thealxlabs",
    platform: "TheAlxLabs",
    handle: "thealxlabs.ca",
    href: "https://thealxlabs.ca",
    icon: "web",
    action: "external",
    order: 3,
    enabled: true,
  },
  {
    id: "email",
    platform: "Email",
    handle: "hi@heyalex.dev",
    href: "mailto:hi@heyalex.dev",
    icon: "mail",
    action: "mailto",
    order: 4,
    enabled: true,
  },
  {
    id: "coffee",
    platform: "Buy me a coffee",
    handle: "alexthegreat",
    href: "https://buymeacoffee.com/alexthegreat",
    icon: "coffee",
    action: "external",
    order: 5,
    enabled: true,
  },
];
