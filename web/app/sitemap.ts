import { projectsConfig } from "@/config/projects";
import { siteConfig } from "@/config/site";
import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseEntries: MetadataRoute.Sitemap = siteConfig.meta.sitemap.map(
    (item) => ({
      ...item,
    }),
  );

  const projectEntries: MetadataRoute.Sitemap = projectsConfig
    .filter((p) => p.enabled !== false)
    .map((p) => ({
      url: `${siteConfig.meta.url}/work/${p.id}`,
      ...(p.updatedAt
        ? { lastModified: new Date(`${p.updatedAt}T00:00:00Z`) }
        : {}),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  return [...baseEntries, ...projectEntries];
}
