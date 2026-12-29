import Image from "next/image";
import Link from "next/link";
import { PaperFrame } from "@/components/shared/paper-frame";
import { featuredConfig } from "@/config/featured";
import { getProjectById } from "@/config/projects";
import { cn } from "@/lib/utils";

/* Three projects shown big: the first takes two thirds of a wide screen, the
   other two share the last third. The rest are in the list under this. */
export function FeaturedWork() {
  const items = featuredConfig.projects.flatMap(({ id, fact }) => {
    const project = getProjectById(id);
    return project ? [{ project, fact }] : [];
  });

  return (
    <section aria-labelledby="featured-heading" className="border-b border-dashed">
      <h2 id="featured-heading" className="section-heading">
        {featuredConfig.title}
      </h2>
      <ul className="grid gap-x-8 gap-y-10 px-6 py-8 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ project, fact }, index) => (
          <li
            key={project.id}
            className={cn(index === 0 && "sm:col-span-2 lg:row-span-2")}
          >
            <Link
              href={`/work/${project.id}`}
              className="group block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              {project.image ? (
                <PaperFrame className="aspect-[16/10] w-full">
                  <Image
                    src={project.image}
                    alt={project.imageAlt ?? ""}
                    fill
                    sizes={index === 0 ? "(min-width: 1024px) 760px, 100vw" : "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"}
                    className="object-cover object-top transition-transform duration-300 motion-safe:group-hover:scale-[1.02]"
                  />
                </PaperFrame>
              ) : null}
              <h3
                className={cn(
                  "mt-4 font-medium text-foreground underline-offset-4 group-hover:underline",
                  index === 0 && "text-xl",
                )}
              >
                {project.title}
              </h3>
              <p className={cn("mt-1 text-sm text-muted-foreground", index === 0 && "sm:text-base")}>
                {project.tagline}
              </p>
              <p className="mt-2 font-mono text-xs text-muted-foreground">{fact}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className="border-t border-dashed px-6 py-4 font-mono text-sm text-muted-foreground">
        {featuredConfig.storiesPrompt}{" "}
        <Link
          href="/stories"
          className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          {featuredConfig.storiesLabel}
        </Link>
      </p>
    </section>
  );
}
