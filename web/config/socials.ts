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

/* Opens a new chat that uses the site's MCP server (send_message, in
   ../src/worker.js) to message Alex. Assistants can only call it once the
   server is connected, so the prompt covers that too. */
const pingPrompt =
  "Use the MCP server at https://heyalex.dev/mcp to send Alexander Wondwossen a message with its send_message tool. If that server isn't connected here, tell me how to add it, or that I can email hi@heyalex.dev instead. The message is whatever I say next.";

export const pingSectionConfig = {
  title: "Or ping me via",
};

export const pingConfig: SocialLink[] = [
  {
    id: "ping-claude",
    platform: "Claude",
    handle: "message me over MCP",
    href: `https://claude.ai/new?q=${encodeURIComponent(pingPrompt)}`,
    icon: "claude",
    action: "external",
    tooltipDefault: "Ping me from Claude",
    order: 1,
    enabled: true,
  },
  {
    id: "ping-chatgpt",
    platform: "ChatGPT",
    handle: "message me over MCP",
    href: `https://chatgpt.com/?q=${encodeURIComponent(pingPrompt)}`,
    icon: "chatgpt",
    action: "external",
    tooltipDefault: "Ping me from ChatGPT",
    order: 2,
    enabled: true,
  },
];
