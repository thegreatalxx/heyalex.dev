import { PaperFrame } from "@/components/shared/paper-frame";
import { Button } from "@/components/ui/button";
import { ogCard } from "@/config/project-media";
import { resumeConfig as resume } from "@/config/resume";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

const card = { ...ogCard("resume"), alt: `${resume.title}: ${resume.name}` };

export const metadata: Metadata = {
  title: resume.title,
  description: resume.summary,
  alternates: { canonical: "/resume" },
  openGraph: {
    type: "profile",
    url: `${siteConfig.meta.url}/resume`,
    title: `${resume.title} · ${resume.name}`,
    description: resume.summary,
    siteName: siteConfig.meta.shortTitle,
    images: [card],
  },
  twitter: {
    card: "summary_large_image",
    title: `${resume.title} · ${resume.name}`,
    description: resume.summary,
    creator: siteConfig.meta.twitterCreator,
    images: [card],
  },
};

const pillClass = "h-10 rounded-full px-5";
const linkClass =
  "rounded-sm underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

/* The PDF is its own one-page layout (scripts/build-resume-pdf.mjs), not a print
   of this page. Printing this page still gives a clean white sheet: see "Résumé
   on paper" in globals.css. */
export default function ResumePage() {
  return (
    <main id="main-content" data-resume-page="" className="min-h-dvh pt-24 pb-24">
      <header className="grid gap-8 border-b border-dashed px-6 pb-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end lg:gap-12">
        <div>
          <h1 className="text-balance font-serif text-5xl leading-none sm:text-6xl">{resume.name}</h1>
          <p className="mt-4 text-pretty text-base text-muted-foreground">
            {resume.role} · {resume.place}
          </p>
          <p className="mt-5 max-w-[58ch] text-pretty text-[15px] leading-7">{resume.summary}</p>
        </div>
        <div>
          <p className="flex items-baseline gap-2.5 font-medium">
            <span aria-hidden="true" className="size-2 shrink-0 -translate-y-px rounded-full bg-success print:hidden" />
            {resume.looking}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{resume.availability}</p>
          <div className="mt-5 flex flex-wrap gap-2 print:hidden">
            {resume.email ? (
              <Button asChild className={`${pillClass} bg-foreground text-background [a]:hover:bg-foreground/85`}>
                <a href={resume.email}>{resume.emailLabel}</a>
              </Button>
            ) : null}
            <Button asChild variant="secondary" className={pillClass}>
              <a href={resume.pdf.href} download>{resume.pdf.label}</a>
            </Button>
          </div>
        </div>
      </header>

      <div className="grid lg:grid-cols-2 print:grid-cols-2">
        <Section title={resume.headings.facts} className="lg:border-r">
          <Pairs items={resume.facts} />
        </Section>
        <Section title={resume.headings.contact}>
          <Pairs
            items={resume.links.map(({ label, href, text }) => ({
              label,
              value: <a href={href} className={linkClass}>{text}</a>,
            }))}
          />
        </Section>
      </div>

      <Section title={resume.headings.work}>
        <ul className="grid gap-x-6 gap-y-8 px-6 py-8 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-2">
          {resume.work.map(({ project, when, line, stack, built }) => (
            <li key={project.id}>
              <Link
                href={`/work/${project.id}`}
                className="group grid grid-cols-[7rem_minmax(0,1fr)] gap-4 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:block"
              >
                {project.image ? (
                  <PaperFrame className="aspect-[16/10] w-full self-start print:hidden">
                    <Image
                      src={project.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 264px, (min-width: 640px) 50vw, 112px"
                      className="object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-[1.02]"
                    />
                  </PaperFrame>
                ) : null}
                <div>
                  <div className="flex items-baseline justify-between gap-3 sm:mt-4">
                    <h3 className="font-medium underline-offset-4 group-hover:underline">{project.title}</h3>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">{when}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{line}</p>
                  <p className="mt-2 font-mono text-xs leading-5 text-muted-foreground">{stack}</p>
                  {built ? (
                    <p className="mt-1 font-mono text-xs leading-5 text-muted-foreground">Built at the {built}</p>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <div className="grid lg:grid-cols-2 print:grid-cols-2">
        <Section title={resume.headings.education} className="lg:border-r">
          <div className="px-6 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-medium">{resume.education.name}</h3>
              <p className="text-sm text-muted-foreground">{resume.education.years}</p>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              {resume.education.items.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="mt-0.5 max-w-[58ch] text-muted-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>
        <Section title={resume.headings.ventures}>
          <ul className="space-y-4 px-6 py-5">
            {resume.ventures.map(({ name, line, href }) => (
              <li key={name}>
                <h3 className="font-medium">
                  {href ? <Link href={href} className={linkClass}>{name}</Link> : name}
                </h3>
                <p className="mt-1 max-w-[58ch] text-sm text-muted-foreground">{line}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <p className="px-6 pt-6 text-sm text-muted-foreground print:hidden">{resume.replies}</p>
    </main>
  );
}

function Section({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn("border-b border-dashed", className)}>
      <h2 className="section-heading border-t-0">{title}</h2>
      {children}
    </section>
  );
}

function Pairs({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-dashed px-6 text-sm">
      {items.map(({ label, value }) => (
        <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 py-3">
          <dt className="text-muted-foreground">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
