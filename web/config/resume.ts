import data from "@/config/heyalex.generated.json";
import { getProjectById } from "@/config/projects";

/* Everything here is written once, in src/index.html, so this page, the
   worker's markdown résumé, /llms.txt and /mcp say the same thing. Only the
   headings and button labels are set in this file. */
const { resume } = data;
const link = (label: string) => resume.links.find(([name]) => name === label)?.[1];

type Venture = { h: string; p: string; links?: string[][] };

export const resumeConfig = {
  title: "Résumé",
  emailLabel: "Email me",
  /** drawn on every build by scripts/build-resume-pdf.mjs */
  pdf: { label: "Download PDF", href: "/alexander-wondwossen-resume.pdf" },
  headings: {
    facts: "At a glance",
    contact: "Contact",
    work: "Selected work",
    education: "Education",
    ventures: "Also running",
  },
  name: resume.name,
  role: resume.role,
  place: resume.place,
  looking: resume.looking,
  availability: resume.availability,
  summary: resume.summary,
  replies: resume.replies,
  email: link("Email"),
  facts: resume.facts.map(([label, value]) => ({ label, value })),
  links: resume.links.map(([label, href, text]) => ({ label, href, text })),
  education: {
    name: [resume.education.level, resume.education.where].filter(Boolean).join(", "),
    years: resume.education.years,
    items: resume.education.items.map(([label, value]) => ({ label, value })),
  },
  work: resume.work.flatMap((id) => {
    const project = getProjectById(id);
    const source = data.projects.find((p) => p.id === id);
    return project && source
      ? [{ project, when: source.y, line: source.d, stack: source.stack, note: project.status === "building" ? resume.building : "built" in source ? `Built at the ${source.built}` : undefined }]
      : [];
  }),
  ventures: ((data.pages.find((page) => page.id === "business")?.sections ?? []) as Venture[]).map(
    ({ h, p, links }) => ({ name: h, line: p, href: links?.[0]?.[1] }),
  ),
};
