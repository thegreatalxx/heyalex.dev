import type { Project } from "@/config/types";
import data from "@/config/heyalex.generated.json";

/* Projects come from src/index.html via scripts/sync-heyalex-data.mjs, so the
   worker's /resume, /llms.txt and /mcp say the same thing as this page. */

export const projectsSectionConfig = {
  title: "Work",
  liveButtonLabel: "Live",
  sourceButtonLabel: "Source code",
  mvpInquiryPrompt: "Need a website for your business?",
  mvpInquiryActionLabel: "Pagecraft Studio",
  mvpInquiryEmailLabel: "Email",
};

type Source = (typeof data.projects)[number] & {
  problem?: string;
  who?: string;
  how?: string[];
  broke?: string;
  next?: string | null;
  links?: string[][];
};

const isGitHub = (url: string) => url.startsWith("https://github.com/");
// a launch post on X is not the product, so it never becomes the "Live" link
const isSocial = (url: string) => /^https:\/\/(x|twitter)\.com\//.test(url);

function toProject(p: Source, order: number): Project {
  const links = (p.links ?? []).map(([, url]) => url);
  const year = Number((p.y.match(/\d{4}/) ?? [""])[0]) || new Date().getFullYear();
  // A case study when the source has the parts, in the same order as the
  // worker's own project pages and markdown.
  const section = (title: string, body?: string | null) => (body ? `## ${title}\n\n${body}` : "");
  const content = [
    section("The problem", p.problem),
    section("Who it helps", p.who),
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
    liveUrl: links.find((u) => !isGitHub(u) && !isSocial(u)),
    githubUrl: links.find(isGitHub),
    tags: p.stack.split(" · "),
    year,
    status: order === 0 ? "building" : "shipped",
    category: p.stack.split(" · ")[0],
    order,
    enabled: true,
  };
}

export const projectsConfig: Project[] = (data.projects as Source[]).map(toProject);

export function getProjectById(id: string): Project | undefined {
  return projectsConfig.find((p) => p.id === id);
}
