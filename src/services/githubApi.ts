import type {
  DailyActivity,
  LanguageStat,
  NamedCount,
  WrappedReport,
} from "../types/models";

const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#facc15",
  Rust: "#f97316",
  Python: "#3b82f6",
  Go: "#06b6d4",
  Java: "#b07219",
  "C++": "#f43f5e",
  C: "#64748b",
  "C#": "#22c55e",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Shell: "#89e051",
  Swift: "#f05138",
  Kotlin: "#a855f7",
  Ruby: "#cc342d",
  PHP: "#777bb4",
  Dart: "#00b4ab",
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function parseGitHubUrl(raw: string): { owner: string; repo: string } | null {
  const cleaned = raw.trim().replace(/\.git$/, "").replace(/\/+$/, "");
  const match = cleaned.match(/github\.com[/:]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

/**
 * Analyze a public GitHub repository using ONLY the GitHub REST API.
 * NEVER clones, NEVER downloads repository contents, and clearly labels metrics as remote API data.
 */
export async function analyzeGitHubRepoWithoutCloning(
  repoUrl: string,
  year: number
): Promise<WrappedReport> {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    throw new Error("Enter a valid GitHub repository URL (e.g. https://github.com/owner/repo).");
  }

  const headers = { Accept: "application/vnd.github+json" };
  const base = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;

  const repoRes = await fetch(base, { headers });
  if (!repoRes.ok) {
    if (repoRes.status === 404) {
      throw new Error("Repository not found or it is private. Public repositories work directly without cloning.");
    }
    if (repoRes.status === 403) {
      throw new Error("GitHub API rate limit reached. Try again later or analyze a local repository.");
    }
    throw new Error(`GitHub API error (HTTP ${repoRes.status}).`);
  }

  const repoData = await repoRes.json();

  const [langsRes, commitActRes, contribRes] = await Promise.all([
    fetch(`${base}/languages`, { headers }).catch(() => null),
    fetch(`${base}/stats/commit_activity`, { headers }).catch(() => null),
    fetch(`${base}/contributors?per_page=10`, { headers }).catch(() => null),
  ]);

  const langBytes: Record<string, number> =
    langsRes && langsRes.ok ? await langsRes.json() : {};
  const totalBytes = Object.values(langBytes).reduce((a, b) => a + b, 0);

  const languages: LanguageStat[] = Object.entries(langBytes)
    .map(([language, bytes]) => ({
      language,
      color: LANG_COLORS[language] ?? "#a78bfa",
      filesTouched: 0,
      commits: 0,
      additions: bytes,
      deletions: 0,
      percentage: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
      isEstimate: true,
      monthly: Array(12).fill(0),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  // Past 52 weeks of commit activity (GitHub API returns 202 while computing; handle gracefully)
  const weeklyActivity: { week: number; total: number; days: number[] }[] =
    commitActRes && commitActRes.status === 200 ? await commitActRes.json() : [];

  const monthlyTotals = Array(12).fill(0);
  const weekdayTotals = Array(7).fill(0);
  const daily: DailyActivity[] = [];
  let totalCommits = 0;
  let activeDays = 0;

  for (const w of weeklyActivity) {
    totalCommits += w.total;
    w.days.forEach((count, dayIdx) => {
      const dt = new Date((w.week + dayIdx * 86400) * 1000);
      monthlyTotals[dt.getUTCMonth()] += count;
      weekdayTotals[dayIdx] += count;
      if (count > 0) activeDays += 1;
      daily.push({
        date: dt.toISOString().slice(0, 10),
        commits: count,
        additions: 0,
        deletions: 0,
        level: count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4,
      });
    });
  }

  const maxStreak = (() => {
    let best = 0;
    let cur = 0;
    for (const d of daily) {
      if (d.commits > 0) {
        cur += 1;
        if (cur > best) best = cur;
      } else {
        cur = 0;
      }
    }
    return best;
  })();

  const monthly: NamedCount[] = MONTHS.map((label, i) => ({
    label,
    commits: monthlyTotals[i],
    additions: 0,
    deletions: 0,
    percentage: totalCommits > 0 ? Math.round((monthlyTotals[i] / totalCommits) * 1000) / 10 : 0,
  }));

  const weekdayDistribution: NamedCount[] = WEEKDAYS.map((label, i) => ({
    label,
    commits: weekdayTotals[i],
    additions: 0,
    deletions: 0,
    percentage: totalCommits > 0 ? Math.round((weekdayTotals[i] / totalCommits) * 1000) / 10 : 0,
  }));

  const mostActiveMonth =
    monthly.filter((m) => m.commits > 0).sort((a, b) => b.commits - a.commits)[0] ?? null;
  const mostActiveWeekday =
    weekdayDistribution.filter((d) => d.commits > 0).sort((a, b) => b.commits - a.commits)[0] ?? null;

  const contribList: { login: string; contributions: number }[] =
    contribRes && contribRes.ok ? await contribRes.json() : [];

  const repoName = repoData.full_name ?? `${parsed.owner}/${parsed.repo}`;

  return {
    id: `gh-remote-${parsed.owner}-${parsed.repo}-${Date.now()}`,
    createdAt: new Date().toISOString(),
    year,
    timezoneLabel: "UTC (GitHub API)",
    includeMerges: true,
    repoPaths: [repoUrl],
    repoNames: [repoName],
    analytics: {
      year,
      timezoneLabel: "UTC (GitHub API)",
      includeMerges: true,
      general: {
        totalCommits,
        uniqueCommits: totalCommits,
        mergeCommits: 0,
        duplicateCommitsSkipped: 0,
        activeDays,
        activeWeeks: weeklyActivity.filter((w) => w.total > 0).length,
        activeMonths: monthly.filter((m) => m.commits > 0).length,
        totalRepositories: 1,
        totalContributors: contribList.length,
        totalFilesModified: 0,
        totalAdditions: 0,
        totalDeletions: 0,
        netLineChanges: 0,
        averageCommitsPerActiveDay:
          activeDays > 0 ? Math.round((totalCommits / activeDays) * 10) / 10 : 0,
        averageLinesPerCommit: 0,
      },
      activity: {
        daily,
        weekly: [],
        monthly,
        weekdayDistribution,
        hourDistribution: [],
        mostActiveDay: daily.reduce<DailyActivity | null>(
          (best, d) => (!best || d.commits > best.commits ? d : best),
          null
        ),
        mostActiveMonth,
        mostActiveWeekday,
        mostActiveHour: null,
        longestStreak: { length: maxStreak, startDate: null, endDate: null },
        currentStreak: { length: 0, startDate: null, endDate: null },
        weekendCommits: weekdayTotals[0] + weekdayTotals[6],
        nightCommits: 0,
        earlyMorningCommits: 0,
        lateNightPercentage: 0,
        weekendPercentage:
          totalCommits > 0
            ? Math.round(((weekdayTotals[0] + weekdayTotals[6]) / totalCommits) * 1000) / 10
            : 0,
        timestampNote: "Remote GitHub API snapshot (last 52 weeks, no local clone created).",
      },
      repositories: [
        {
          name: repoName,
          path: repoUrl,
          commits: totalCommits,
          additions: 0,
          deletions: 0,
          filesModified: 0,
          contributors: contribList.length,
          percentage: 100,
          firstCommitDate: null,
          lastCommitDate: repoData.pushed_at?.slice(0, 10) ?? null,
          activeDays,
          isShallow: false,
          monthlyCommits: monthly,
          topLanguage: languages[0]?.language ?? repoData.language ?? null,
        },
      ],
      mostActiveRepository: {
        name: repoName,
        path: repoUrl,
        commits: totalCommits,
        additions: 0,
        deletions: 0,
        filesModified: 0,
        contributors: contribList.length,
        percentage: 100,
        firstCommitDate: null,
        lastCommitDate: repoData.pushed_at?.slice(0, 10) ?? null,
        activeDays,
        isShallow: false,
        monthlyCommits: monthly,
        topLanguage: languages[0]?.language ?? repoData.language ?? null,
      },
      topFiles: [],
      topDirectories: [],
      topExtensions: [],
      languages,
      contributors: contribList.map((c) => ({
        name: c.login,
        email: "",
        commits: c.contributions,
        additions: 0,
        deletions: 0,
        activeDays: 0,
        percentage: 0,
      })),
      firstCommit: null,
      lastCommit: null,
      largestCommit: null,
      warnings:
        commitActRes?.status === 202
          ? ["GitHub is still computing commit activity stats for this repository; try again in a few seconds."]
          : [],
      notes: [
        "Analyzed remotely via the GitHub REST API — no repository files were cloned or downloaded.",
        `Remote metadata: ${repoData.stargazers_count ?? 0} stars • ${repoData.forks_count ?? 0} forks • ${repoData.open_issues_count ?? 0} open issues.`,
        "Line additions/deletions, per-file history, and hourly timestamps require local read-only Git analysis.",
      ],
    },
    achievements: [],
    comparison: null,
    slides: [
      { id: "intro", index: 0, title: "Git Wrapped", subtitle: "Remote GitHub Snapshot", theme: "aurora" },
      { id: "total-commits", index: 1, title: "Total Commits", subtitle: "Past 52 weeks (API)", theme: "violet" },
      { id: "calendar", index: 2, title: "Activity Calendar", subtitle: "Weekly contribution matrix", theme: "ocean" },
      { id: "languages", index: 3, title: "Languages", subtitle: "GitHub byte breakdown", theme: "prism" },
      { id: "summary", index: 4, title: "Summary Card", subtitle: "Ready to share", theme: "aurora" },
    ],
    developerPersona: repoData.stargazers_count > 100 ? "Open-Source Spotlight" : "Remote Repository Snapshot",
    developerPersonaDescription:
      repoData.description || "Analyzed directly via GitHub API without cloning.",
    personaReasons: [
      `${repoData.stargazers_count ?? 0} stars and ${repoData.forks_count ?? 0} forks on GitHub.`,
      "Metrics reflect remote API data (last 52 weeks) — zero local clone created.",
    ],
    narrativeHeadline: `${totalCommits.toLocaleString()} commits in the last 52 weeks across ${repoName}.`,
    peakMonthNarrative: mostActiveMonth
      ? `${mostActiveMonth.label} led the past year with ${mostActiveMonth.commits} commits.`
      : "Monthly commit activity is still warming up on GitHub.",
    shareSummary: `${repoName} on GitHub: ${totalCommits} commits in the last 52 weeks • ${languages[0]?.language ?? "Mixed"} • ${repoData.stargazers_count ?? 0} stars (Git Wrapped)`,
  };
}
