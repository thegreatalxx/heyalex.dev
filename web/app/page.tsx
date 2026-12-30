import dynamic from "next/dynamic";
import { About } from "@/components/landing/about";
import { Bookmarks } from "@/components/landing/bookmarks";
import { Bookshelf } from "@/components/landing/bookshelf";
import { Certifications } from "@/components/landing/certifications";
import { FeaturedWork } from "@/components/landing/featured-work";
import { Footer } from "@/components/landing/footer";
import { GitHubSection, getGithubCalendar } from "@/components/landing/github-section";
import { Hero } from "@/components/landing/hero";
import { Insights } from "@/components/landing/insights";
import { TorontoSkyline } from "@/components/landing/toronto-skyline";
import { TokenBurn } from "@/components/landing/token-burn";
import { Skills } from "@/components/landing/skills";
import { SideNote } from "@/components/shared/side-note";
import { projectsConfig, projectsSectionConfig } from "@/config/projects";
import { featuredConfig } from "@/config/featured";
import { skillsSectionConfig } from "@/config/skills";
import { getEnabledBooks } from "@/config/books";
import { sectionNotes } from "@/config/section-notes";
import { siteConfig } from "@/config/site";
import type { SectionId } from "@/config/types";
import type { ReactElement } from "react";
import type { ProjectExplorerItem } from "@/components/project-explorer";

const HomeProjectExplorer = dynamic(() =>
  import("@/components/landing/home-project-explorer").then(
    (mod) => mod.HomeProjectExplorer,
  ),
);
const Social = dynamic(() => import("@/components/landing/social"));
const SponsorsSection = dynamic(() =>
  import("@/components/landing/sponsors").then((mod) => mod.SponsorsSection),
);
const Testimonials = dynamic(() =>
  import("@/components/landing/testimonials").then((mod) => mod.Testimonials),
);
const HomeSectionRail = dynamic(() =>
  import("@/components/landing/home-section-rail").then(
    (mod) => mod.HomeSectionRail,
  ),
);

/* The explorer never reads case-study content, tags, or status, so those
   fields stay on the server instead of crossing the client boundary. */
const featuredIds = new Set<string>(featuredConfig.projects.map((p) => p.id));
const explorerProjects: ProjectExplorerItem[] = projectsConfig
  .filter((project) => !featuredIds.has(project.id))
  .map((project) => ({
    id: project.id,
    title: project.title,
    subtitle: project.tagline,
    year: project.year,
    description: project.description,
    category: project.category,
    // no liveUrl: the explorer would link straight to it and skip the project's
    // own page, which has the story and the "Live" button
    href: `/work/${project.id}`,
    githubUrl: project.githubUrl,
    image: project.image,
    imageAlt: project.imageAlt,
    enabled: project.enabled,
    order: project.order,
  }));

// Disabled sections (experience, services, workflow, contact) are intentionally
// omitted here so Turbopack does not include their client chunks in `/` while
// their sectionFlags remain false. Re-add a factory here when enabling one.
type GridSection = SectionId | "tokens" | "featured";
// Sections that take the whole row on wide screens.
const FULL_ROW = new Set<GridSection>(["about", "featured", "tokens", "github", "socials"]);

const staticSections: Partial<
  Record<Exclude<SectionId, "github">, () => ReactElement>
> = {
  socials: () => <Social />,
  skills: () => <Skills />,
  about: () => <About />,
  testimonials: () => <Testimonials />,
  projects: () => (
    <HomeProjectExplorer
      projects={explorerProjects}
      title={featuredConfig.moreTitle}
    />
  ),
  bookmarks: () => <Bookmarks />,
  bookshelf: () => (
    <Bookshelf
      books={getEnabledBooks().map((book) => ({
        id: book.id,
        title: book.title,
        author: book.author,
        cover: book.cover,
        spine: {
          src: book.spine.src,
          height: book.spine.height,
          width: book.spine.width,
        },
      }))}
    />
  ),
  certifications: () => <Certifications />,
  insights: () => <Insights />,
  sponsors: () => <SponsorsSection />,
};

export default async function Home() {
  // Resolved before the sections and the rail, so a failed fetch leaves out
  // both the GitHub section and its rail entry instead of an empty jump target.
  const githubCalendar = await getGithubCalendar();
  const showGithub = githubCalendar !== null;
  const visibleSections = siteConfig.sectionOrder.filter(
    (id) => siteConfig.sectionFlags[id] && (id !== "github" || showGithub),
  );
  // The big project cards come right before the list of the rest, and the ashy
  // cards close the page; on wide screens the other sections pair up two a row.
  const gridSections: GridSection[] = [
    ...visibleSections.flatMap((id) =>
      id === "projects" ? ["featured" as const, id] : [id],
    ),
    "tokens",
  ];
  // #projects is where every "Work" link lands, so that's the big cards.
  const anchor = (id: GridSection) =>
    id === "featured" ? "projects" : id === "projects" ? "more-work" : id;
  // Which half-width sections start a row, so only those get the divider.
  let column = 0;
  const leftHalf = new Set<GridSection>();
  for (const id of gridSections) {
    if (FULL_ROW.has(id)) column = 0;
    else {
      if (column === 0) leftHalf.add(id);
      column = (column + 1) % 2;
    }
  }

  return (
    <>
      <main
        id="main-content"
        className="relative flex min-h-dvh flex-col gap-y-4 bg-background pt-0"
      >
        <div id="hero" className="bg-background scroll-mt-20">
          <TorontoSkyline />
          <Hero />
        </div>
        <div className="lg:grid lg:grid-cols-2 lg:items-stretch">
        {gridSections.map((sectionId) => {

          const renderSection =
            sectionId === "tokens"
              ? () => <TokenBurn />
              : sectionId === "featured"
                ? () => <FeaturedWork />
              : sectionId === "github"
                ? null
                : staticSections[sectionId];
          if (sectionId !== "github" && !renderSection) {
            return null;
          }

          const content =
            sectionId === "github" && githubCalendar ? (
              <GitHubSection key="github" compact={githubCalendar} />
            ) : (
              renderSection!()
            );
          const note = sectionId === "tokens" || sectionId === "featured" ? undefined : sectionNotes[sectionId];

          return (
            <div
              key={sectionId}
              id={anchor(sectionId)}
              // the sections, not <main>, clip what spills into the gutters below xl, so the
              // full-bleed skyline in #hero is never cut to the column
              className={`relative overflow-x-clip bg-background scroll-mt-20 xl:overflow-x-visible ${FULL_ROW.has(sectionId) ? "lg:col-span-2" : leftHalf.has(sectionId) ? "lg:border-r lg:border-dashed" : ""}`}
            >
              {note && <SideNote side={note.side}>{note.text}</SideNote>}
              {content}
            </div>
          );
        })}
        </div>
      </main>
      <Footer />
      <HomeSectionRail
        items={[
          { id: "hero", label: "Top" },
          ...gridSections.map((id) => ({
            id: anchor(id),
            label:
              id === "github"
                ? "GitHub"
                : id === "tokens"
                  ? "Tokens"
                : id === "featured"
                  ? projectsSectionConfig.title
                : id === "projects"
                  ? featuredConfig.moreTitle
                  : id === "skills"
                    ? skillsSectionConfig.title
                    : `${id.charAt(0).toUpperCase()}${id.slice(1)}`,
          })),
        ]}
      />
      <div aria-hidden="true" className="bottom-fade" />
    </>
  );
}
