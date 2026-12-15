import { usesConfig } from "@/config/uses";
import { skillsConfig, skillsSectionConfig } from "@/config/skills";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: usesConfig.title,
  description: usesConfig.description,
  alternates: { canonical: "/uses" },
};

export default function UsesPage() {
  return (
    <main id="main-content" className="min-h-dvh pt-20 pb-16">
      <header className="space-y-2 border-b border-dashed px-6 pb-6">
        <h1 className="text-2xl font-semibold">{usesConfig.title}</h1>
        <p className="max-w-[62ch] text-sm text-muted-foreground">{usesConfig.intro}</p>
      </header>
      <div className="grid lg:grid-cols-2">
        {[...usesConfig.groups, ...stackGroups()].map((group, index) => (
          <section
            key={group.title}
            className={`border-b border-dashed ${index % 2 === 0 ? "lg:border-r" : ""}`}
          >
            <h2 className="section-heading border-t-0">{group.title}</h2>
            <ul className="divide-y divide-dashed px-6 font-mono text-sm">
              {group.items.map((item) => (
                <li key={item.name} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                  <span className="text-foreground">{item.name}</span>
                  {item.note ? <span className="text-muted-foreground">{item.note}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="px-6 pt-6 font-mono text-xs text-muted-foreground">
        <a href={usesConfig.footnote.href} className="underline decoration-border underline-offset-4 hover:text-foreground">
          {usesConfig.footnote.label}
        </a>
      </p>
    </main>
  );
}

/** The home page's Stack section, reused so the two never disagree. */
function stackGroups() {
  const enabled = skillsConfig.filter((skill) => skill.enabled).sort((a, b) => a.order - b.order);
  return skillsSectionConfig.categories
    .map((category) => ({
      title: category.label,
      items: enabled.filter((skill) => skill.category === category.id).map((skill) => ({ name: skill.name, note: "" })),
    }))
    .filter((group) => group.items.length > 0);
}
