import { siteConfig } from "@/config/site";
import type { Project } from "@/config/types";

const SOFTWARE_TYPES = new Set(["SoftwareApplication", "WebApplication"]);

/* The thing the page is about, typed from the explicit `schema` field each
   project carries in src/index.html. Only software gets the #software id,
   applicationCategory and operatingSystem. */
function buildMainEntity(project: Project, pageUrl: string) {
  const person = { "@id": `${siteConfig.meta.url}/#person` };
  const common = {
    name: project.title,
    description: project.description,
    url: project.liveUrl ?? pageUrl,
    mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
    ...(project.image ? { image: `${siteConfig.meta.url}${project.image}` } : {}),
    keywords: project.tags.join(", "),
  };
  const { type, category, os } = project.schema;

  if (type === "Service") {
    return { "@type": "Service", "@id": `${pageUrl}#service`, ...common, provider: person };
  }

  if (type === "Organization") {
    const profiles = project.links.filter((link) => link.kind !== "web").map((link) => link.url);
    return {
      "@type": "Organization",
      "@id": `${pageUrl}#organization`,
      ...common,
      founder: person,
      ...(profiles.length ? { sameAs: profiles } : {}),
    };
  }

  const dated = {
    author: person,
    datePublished: String(project.year),
    ...(project.updatedAt ? { dateModified: project.updatedAt } : {}),
  };

  if (!SOFTWARE_TYPES.has(type)) {
    return { "@type": type, "@id": `${pageUrl}#work`, ...common, ...dated };
  }

  return {
    "@type": type,
    "@id": `${pageUrl}#software`,
    ...common,
    ...(category ? { applicationCategory: category } : {}),
    ...(os ? { operatingSystem: os } : {}),
    ...dated,
  };
}

/* codeRepository is not a property of SoftwareApplication, so each GitHub repo
   is its own SoftwareSourceCode that names the app it builds (targetProduct).
   Only software has source code here; Mono has two repos, so two of these. */
function buildSourceCode(project: Project, pageUrl: string, entityId: string) {
  if (!SOFTWARE_TYPES.has(project.schema.type)) return [];
  return project.links
    .filter((link) => link.kind === "github")
    .map((link, i) => ({
      "@type": "SoftwareSourceCode",
      "@id": `${pageUrl}#source${i ? `-${i + 1}` : ""}`,
      name: link.label,
      codeRepository: link.url,
      author: { "@id": `${siteConfig.meta.url}/#person` },
      targetProduct: { "@id": entityId },
    }));
}

export function buildProjectJsonLd(project: Project) {
  const pageUrl = `${siteConfig.meta.url}/work/${project.id}`;
  const title = `${project.title}: ${project.tagline}`;
  const entity = buildMainEntity(project, pageUrl);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: siteConfig.meta.url,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Work",
            item: `${siteConfig.meta.url}/#projects`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: project.title,
            item: pageUrl,
          },
        ],
      },
      entity,
      ...buildSourceCode(project, pageUrl, entity["@id"]),
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${title} | ${siteConfig.meta.shortTitle}`,
        description: project.description,
        isPartOf: { "@id": `${siteConfig.meta.url}/#website` },
        about: { "@id": entity["@id"] },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      },
    ],
  };
}
