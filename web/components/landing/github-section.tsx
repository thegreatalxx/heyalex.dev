import { GitHubActivity } from "@/components/landing/github-activity";
import { githubSectionConfig } from "@/config/github";
import { siteConfig } from "@/config/site";
import { fetchGithubData } from "@/lib/github/github";
import {
  buildActivityCalendar,
  encodeCompactCalendar,
  type CompactActivityCalendar,
} from "@/lib/github/github-activity";

/* Fetched once by the page (at build time; the page is prerendered), so the
   page knows whether the section will render before it builds the section
   rail. Returns null, and the section and its rail entry are left out, when
   the section is switched off, GITHUB_TOKEN is missing, or GitHub fails. */
export async function getGithubCalendar(): Promise<CompactActivityCalendar | null> {
  if (!siteConfig.sectionFlags.github || !process.env.GITHUB_TOKEN) return null;
  try {
    const contributions = await fetchGithubData(siteConfig.personal.githubUsername);
    const calendar = buildActivityCalendar(contributions, githubSectionConfig.minWeeks);
    return calendar ? encodeCompactCalendar(calendar, githubSectionConfig.minWeeks) : null;
  } catch (error) {
    console.error("GitHub section left out:", error);
    return null;
  }
}

export function GitHubSection({ compact }: { compact: CompactActivityCalendar }) {
  return (
    <div className="border-t border-dashed p-2">
      <GitHubActivity key={compact.end} compact={compact} />
    </div>
  );
}
