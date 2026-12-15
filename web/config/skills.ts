import type { SkillCategoryConfig, SkillItem } from "@/config/types";

/* Mirrors the Stack list on heyalex.dev. */
export const skillsSectionConfig = {
  title: "Stack",
  categories: [
    { id: "language", label: "Language" },
    { id: "frontend", label: "Frontend" },
    { id: "backend", label: "Backend" },
    { id: "ai-hardware", label: "AI & hardware" },
  ] as SkillCategoryConfig[],
};

export const skillsConfig: SkillItem[] = [
  { id: "swift", name: "Swift", icon: "swift", category: "language", order: 1, enabled: true },
  { id: "typescript", name: "TypeScript", icon: "typescript", category: "language", order: 2, enabled: true },
  { id: "python", name: "Python", icon: "python", category: "language", order: 3, enabled: true },
  { id: "cpp", name: "C++", icon: "cpp", category: "language", order: 4, enabled: true },
  { id: "swiftui", name: "SwiftUI", icon: "apple", category: "frontend", order: 5, enabled: true },
  { id: "react", name: "React", icon: "react", category: "frontend", order: 6, enabled: true },
  { id: "vite", name: "Vite", icon: "vite", category: "frontend", order: 7, enabled: true },
  { id: "tailwind", name: "Tailwind", icon: "tailwind", category: "frontend", order: 8, enabled: true },
  { id: "activitykit", name: "ActivityKit", icon: "apple", category: "frontend", order: 9, enabled: true },
  { id: "cloudflare-workers", name: "Cloudflare Workers", icon: "cloudflare-workers", category: "backend", order: 10, enabled: true },
  { id: "supabase", name: "Supabase", icon: "supabase", category: "backend", order: 11, enabled: true },
  { id: "streamlit", name: "Streamlit", icon: "streamlit", category: "backend", order: 12, enabled: true },
  { id: "claude", name: "Claude", icon: "claude", category: "ai-hardware", order: 13, enabled: true },
  { id: "mcp-servers", name: "MCP servers", icon: "mcp", category: "ai-hardware", order: 14, enabled: true },
  { id: "ollama", name: "Ollama", icon: "ollama", category: "ai-hardware", order: 15, enabled: true },
  { id: "whisper", name: "Whisper", icon: "openai", category: "ai-hardware", order: 16, enabled: true },
  { id: "openrouter", name: "OpenRouter", icon: "openrouter", category: "ai-hardware", order: 17, enabled: true },
  { id: "esp32", name: "ESP32", icon: "esp32", category: "ai-hardware", order: 18, enabled: true },
];
