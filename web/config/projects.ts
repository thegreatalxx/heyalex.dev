import type { Project, ProjectLink, ProjectSchema } from "@/config/types";
import data from "@/config/heyalex.generated.json";
import { projectImage } from "@/config/project-media";

/* Projects come from src/index.html via scripts/sync-heyalex-data.mjs, so the
   worker's /resume, /llms.txt and /mcp say the same thing as this page. */

export const projectsSectionConfig = {
  title: "Work",
  liveButtonLabel: "Live",
  sourceButtonLabel: "Source code",
  mvpInquiryPrompt: "Need a website for your business?",
  mvpInquiryEmailLabel: "Email",
};

type Source = (typeof data.projects)[number] & {
  built?: string;
  problem?: string;
  who?: string;
  /** what it believes: one entry is a paragraph, several are a list */
  philosophy?: string[];
  how?: string[];
  broke?: string;
  next?: string | null;
  links?: string[][];
  schema: ProjectSchema;
  ask?: string[];
  /** "shipped" when it isn't set */
  status?: string;
};

const isGitHub = (url: string) => url.startsWith("https://github.com/");
// a launch post on X is not the product, so it never becomes the "Live" link
const isSocial = (url: string) => /^https:\/\/(x|twitter)\.com\//.test(url);

const linkKind = (url: string): ProjectLink["kind"] =>
  isGitHub(url) ? "github" : isSocial(url) ? "social" : "web";

function toProject(p: Source, order: number): Project {
  const links: ProjectLink[] = (p.links ?? []).map(([label, url]) => ({
    label,
    url,
    kind: linkKind(url),
  }));
  const year = Number((p.y.match(/\d{4}/) ?? [""])[0]) || new Date().getFullYear();
  // A case study when the source has the parts, in the same order as the
  // worker's own project pages and markdown.
  const section = (title: string, body?: string | null) => (body ? `## ${title}\n\n${body}` : "");
  const content = [
    p.built ? `Built at the ${p.built}.` : "",
    section("The problem", p.problem),
    section("Who it helps", p.who),
    section(
      "Philosophy",
      p.philosophy && p.philosophy.length > 1
        ? p.philosophy.map((line) => `- ${line}`).join("\n")
        : p.philosophy?.[0],
    ),
    section("How it works", p.how?.map((step, i) => `${i + 1}. ${step}`).join("\n")),
    section("What broke", p.broke),
    section("What's next", p.next),
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    id: p.id,
    title: p.n,
    tagline: p.d.replace(/\.$/, ""),
    description: p.what ?? p.d,
    content: content || undefined,
    ...projectImage(p.id),
    // a company links to each of its products, so none of them is its "Live" link
    liveUrl:
      p.schema.type === "Organization" ? undefined : links.find((l) => l.kind === "web")?.url,
    githubUrl: links.find((l) => l.kind === "github")?.url,
    links,
    schema: p.schema,
    ...(p.ask
      ? { ask: { text: p.ask[0], href: p.ask[1], linkText: p.ask[2] } }
      : {}),
    tags: p.stack.split(" · "),
    year,
    status: (p.status as Project["status"] | undefined) ?? "shipped",
    category: p.stack.split(" · ")[0],
    order,
    enabled: true,
  };
}

export const projectsConfig: Project[] = (data.projects as Source[]).map(toProject);

export function getProjectById(id: string): Project | undefined {
  return projectsConfig.find((p) => p.id === id);
}
