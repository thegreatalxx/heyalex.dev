import { getProjectById } from "@/config/projects";
import { storiesConfig } from "@/config/stories";
import { siteConfig } from "@/config/site";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: storiesConfig.title,
  description: storiesConfig.description,
  alternates: { canonical: "/stories" },
  openGraph: {
    type: "article",
    url: `${siteConfig.meta.url}/stories`,
    title: storiesConfig.title,
    description: storiesConfig.description,
    siteName: siteConfig.meta.shortTitle,
    images: [siteConfig.meta.ogImage],
  },
};

export default function StoriesPage() {
  return (
    <main id="main-content" className="min-h-dvh pt-24 pb-16">
      <header className="space-y-2 border-b border-dashed px-6 pb-6">
        <h1 className="text-2xl font-semibold">{storiesConfig.title}</h1>
        <p className="max-w-[62ch] text-sm text-muted-foreground">{storiesConfig.intro}</p>
      </header>
      {storiesConfig.stories.map((story) => (
        <article
          key={story.id}
          id={story.id}
          className="grid scroll-mt-20 gap-x-10 gap-y-3 border-b border-dashed px-6 py-10 lg:grid-cols-[12rem_minmax(0,1fr)]"
        >
          <p className="font-mono text-xs leading-7 text-muted-foreground">
            <Link
              href={`/work/${story.projectId}`}
              className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              {getProjectById(story.projectId)?.title}
            </Link>
            <span> · {story.when}</span>
          </p>
          <div className="max-w-[62ch]">
            <h2 className="text-balance font-serif text-2xl italic leading-tight">
              <a href={`#${story.id}`}>{story.title}</a>
            </h2>
            <div className="mt-4 space-y-3 text-[15px] leading-7 text-muted-foreground">
              {story.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>
        </article>
      ))}
    </main>
  );
}
