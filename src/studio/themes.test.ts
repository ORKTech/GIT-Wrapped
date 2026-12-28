import { describe, expect, it } from "vitest";
import { parseGitHubUrl } from "../services/githubApi";
import { renderShareCardToSvg } from "./renderSvg";
import {
  SHARE_CARDS,
  SOCIAL_TEMPLATES,
  STUDIO_THEMES,
  WALLPAPER_LAYOUTS,
  WALLPAPER_RESOLUTIONS,
  getStudioTheme,
} from "./themes";
import { WALLPAPER_COLLECTIONS, WALLPAPER_DESIGNS } from "./wallpaperEngine";
import { SUMMARY_COMPOSITIONS } from "./summaryPoster";
import type { WrappedReport } from "../types/models";

const sampleReport: WrappedReport = {
  id: "test-1",
  createdAt: "2026-12-28T00:00:00Z",
  year: 2026,
  timezoneLabel: "UTC",
  includeMerges: false,
  repoPaths: ["/demo"],
  repoNames: ["git-wrapped"],
  analytics: {
    year: 2026,
    timezoneLabel: "UTC",
    includeMerges: false,
    general: {
      totalCommits: 420,
      uniqueCommits: 420,
      mergeCommits: 0,
      duplicateCommitsSkipped: 0,
      activeDays: 120,
      activeWeeks: 30,
      activeMonths: 11,
      totalRepositories: 4,
      totalContributors: 2,
      totalFilesModified: 88,
      totalAdditions: 12500,
      totalDeletions: 4100,
      netLineChanges: 8400,
      averageCommitsPerActiveDay: 3.5,
      averageLinesPerCommit: 39.5,
    },
    activity: {
      daily: [{ date: "2026-01-01", commits: 4, additions: 50, deletions: 10, level: 3 }],
      weekly: [],
      monthly: [{ label: "October", commits: 72, additions: 0, deletions: 0, percentage: 17.1 }],
      weekdayDistribution: [{ label: "Wednesday", commits: 90, additions: 0, deletions: 0, percentage: 21.4 }],
      hourDistribution: [{ label: "22:00", commits: 60, additions: 0, deletions: 0, percentage: 14.2 }],
      mostActiveDay: null,
      mostActiveMonth: { label: "October", commits: 72, additions: 0, deletions: 0, percentage: 17.1 },
      mostActiveWeekday: { label: "Wednesday", commits: 90, additions: 0, deletions: 0, percentage: 21.4 },
      mostActiveHour: { label: "22:00", commits: 60, additions: 0, deletions: 0, percentage: 14.2 },
      longestStreak: { length: 18, startDate: "2026-10-01", endDate: "2026-10-18" },
      currentStreak: { length: 4, startDate: "2026-12-25", endDate: "2026-12-28" },
      weekendCommits: 80,
      nightCommits: 95,
      earlyMorningCommits: 10,
      lateNightPercentage: 22.6,
      weekendPercentage: 19.0,
      timestampNote: "UTC",
    },
    repositories: [],
    mostActiveRepository: {
      name: "git-wrapped",
      path: "/demo",
      commits: 220,
      additions: 6000,
      deletions: 1200,
      filesModified: 40,
      contributors: 1,
      percentage: 52.4,
      firstCommitDate: "2026-01-01",
      lastCommitDate: "2026-12-28",
      activeDays: 80,
      isShallow: false,
      monthlyCommits: [],
      topLanguage: "Rust",
    },
    topFiles: [],
    topDirectories: [],
    topExtensions: [],
    languages: [{ language: "Rust", color: "#f97316", filesTouched: 20, commits: 150, additions: 5000, deletions: 900, percentage: 60, isEstimate: false, monthly: [] }],
    contributors: [],
    firstCommit: null,
    lastCommit: null,
    largestCommit: null,
    warnings: [],
    notes: [],
  },
  achievements: [],
  comparison: null,
  slides: [],
  developerPersona: "The Consistent Builder",
  developerPersonaDescription: "Steady progress all year.",
  personaReasons: ["420 commits across 120 active days."],
  narrativeHeadline: "420 commits. Countless iterations. One year of building.",
  peakMonthNarrative: "October was your month.",
  shareSummary: "summary",
};

describe("studio themes, formats, SVG & GitHub API parser", () => {
  it("contains all 6 signature design families and 10 themes", () => {
    expect(STUDIO_THEMES.length).toBe(10);
    const styles = new Set(STUDIO_THEMES.map((t) => t.layoutStyle));
    expect(styles.has("wrapped")).toBe(true);
    expect(styles.has("github")).toBe(true);
    expect(styles.has("editorial")).toBe(true);
    expect(styles.has("cyberpunk")).toBe(true);
    expect(styles.has("minimal")).toBe(true);
    expect(styles.has("terminal")).toBe(true);
    expect(getStudioTheme("editorial").isLight).toBe(true);
  });

  it("includes exact requested social & desktop dimensions and 16 cards", () => {
    expect(SHARE_CARDS.length).toBe(16);
    expect(WALLPAPER_LAYOUTS.length).toBe(8);
    expect(WALLPAPER_RESOLUTIONS.length).toBe(6);
    const li = SOCIAL_TEMPLATES.find((t) => t.id === "li-landscape");
    expect(li?.width).toBe(1200);
    expect(li?.height).toBe(627);
    const wa = SOCIAL_TEMPLATES.find((t) => t.id === "whatsapp-card");
    expect(wa?.width).toBe(1080);
    expect(wa?.height).toBe(1350);
  });

  it("provides 10 wallpaper collections, 30 unique compositions, and 4 master summary posters", () => {
    expect(WALLPAPER_COLLECTIONS.length).toBe(10);
    expect(WALLPAPER_DESIGNS.length).toBe(30);
    expect(new Set(WALLPAPER_DESIGNS.map((d) => d.id)).size).toBe(30);
    for (const c of WALLPAPER_COLLECTIONS) {
      expect(WALLPAPER_DESIGNS.filter((d) => d.collectionId === c.id).length).toBe(3);
    }
    expect(SUMMARY_COMPOSITIONS.length).toBe(4);
  });

  it("generates valid Git Wrapped-only vector SVG with privacy redaction", () => {
    const svg = renderShareCardToSvg({
      report: sampleReport,
      cardId: "year-in-code",
      themeId: "github-dark",
      width: 1200,
      height: 627,
      hideRepoNames: true,
      hideAuthors: false,
      hideBranding: false,
      showWatermark: true,
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="627"');
    expect(svg).toContain("Git Wrapped");
    expect(svg).not.toContain("RK_TechPulse");
    expect(svg).toContain("Private Repository");
    expect(svg).not.toContain("git-wrapped");
  });

  it("parses public GitHub URLs without cloning", () => {
    expect(parseGitHubUrl("https://github.com/rust-lang/rust")).toEqual({
      owner: "rust-lang",
      repo: "rust",
    });
    expect(parseGitHubUrl("https://github.com/RK-TechPulse/git-wrapped.git")).toEqual({
      owner: "RK-TechPulse",
      repo: "git-wrapped",
    });
    expect(parseGitHubUrl("https://example.com/not-github")).toBeNull();
  });
});
