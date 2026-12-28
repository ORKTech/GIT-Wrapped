import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  Download,
  Flame,
  FolderGit2,
  GitCommitHorizontal,
  Play,
  Sparkles,
  Trophy,
} from "lucide-react";
import { HeatmapCalendar } from "../charts/HeatmapCalendar";
import { MonthlyTrendChart } from "../charts/AnalyticsCharts";
import { Button, Card, EmptyState } from "../components/UI";
import { useApp } from "../stores/AppContext";
import { downloadCompleteWrappedBundle } from "../studio/downloadWrapped";
import { formatBytes, formatNumber } from "../utils/format";

export function HomePage() {
  const {
    repositories,
    activeReport,
    preferences,
    runAnalysis,
    setPage,
    setExportOpen,
    showNotice,
  } = useApp();
  const [downloading, setDownloading] = useState(false);

  const handleDownloadWrapped = async () => {
    if (!activeReport) return;
    setDownloading(true);
    try {
      const res = await downloadCompleteWrappedBundle(activeReport, {
        hideRepoNames: preferences.hideRepoNamesOnExport,
        hideAuthors: preferences.hideAuthorsOnExport,
        showBranding: preferences.showBrandingOnExport,
      });
      if (res) {
        showNotice(`Downloaded complete Wrapped (${res.fileCount} files, ${formatBytes(res.bytesWritten)})`);
      }
    } finally {
      setDownloading(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear - i);
  const [selectedYear, setSelectedYear] = useState(
    activeReport?.year ?? preferences.defaultYear
  );

  const selectedRepos = repositories.filter(
    (r) => r.isValid && r.selected && !r.excluded
  );

  const handleAnalyze = async () => {
    const report = await runAnalysis(undefined, selectedYear);
    if (report) setPage("home");
  };

  if (repositories.length === 0) {
    return (
      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-ink">
              Welcome to <span className="gradient-text">Git Wrapped</span>
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              Your year in code — analyzed locally and completely offline.
            </p>
          </div>
        </header>

        <EmptyState
          icon={<FolderGit2 className="w-7 h-7" />}
          title="No repositories added yet"
          description="Add a local Git repository or scan a folder containing your projects to generate your real annual coding report."
          action={
            <div className="flex flex-wrap gap-3 justify-center">
              <Button variant="primary" onClick={() => setPage("repositories")}>
                Add Repositories
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button variant="secondary" onClick={() => setPage("welcome")}>
                Open Guided Setup
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const g = activeReport?.analytics.general;
  const a = activeReport?.analytics.activity;
  const unlocked = activeReport
    ? activeReport.achievements.filter((x) => x.unlocked).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400 mb-1">
            Overview
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            {activeReport
              ? `${activeReport.year} Year in Code`
              : "Ready to analyze"}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {activeReport
              ? `${activeReport.developerPersona} — ${activeReport.developerPersonaDescription}`
              : `${selectedRepos.length} repository(ies) selected for local analysis.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl bg-surface-elevated border border-line px-3 py-2 text-sm text-ink"
            aria-label="Select reporting year"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <Button variant="secondary" onClick={handleAnalyze}>
            <Play className="w-4 h-4" />
            {activeReport ? "Re-analyze" : "Run Analysis"}
          </Button>
          {activeReport && (
            <Button variant="primary" onClick={() => setPage("wrapped")}>
              <Sparkles className="w-4 h-4" />
              Open Wrapped Story
            </Button>
          )}
        </div>
      </header>

      {!activeReport ? (
        <EmptyState
          icon={<Sparkles className="w-7 h-7" />}
          title="Ready to build your first report"
          description={`You have ${selectedRepos.length} active repository(ies) selected. Click Run Analysis to compute real commit history and generate your Wrapped story for ${selectedYear}.`}
          action={
            <Button variant="primary" size="lg" onClick={handleAnalyze}>
              <Play className="w-4 h-4" />
              Analyze {selectedYear}
            </Button>
          }
        />
      ) : (
        <>
          {/* Hero KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span>Total Commits</span>
                <GitCommitHorizontal className="w-4 h-4 text-violet-400" />
              </div>
              <div className="text-3xl font-bold text-ink">
                {formatNumber(g!.totalCommits)}
              </div>
              <div className="text-xs text-ink-faint mt-1">
                {g!.totalRepositories} repo(s) • {g!.totalContributors} contributor(s)
              </div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span>Active Days</span>
                <Calendar className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-3xl font-bold text-ink">
                {formatNumber(g!.activeDays)}
              </div>
              <div className="text-xs text-ink-faint mt-1">
                {g!.averageCommitsPerActiveDay.toFixed(1)} avg commits/day
              </div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span>Longest Streak</span>
                <Flame className="w-4 h-4 text-orange-400" />
              </div>
              <div className="text-3xl font-bold text-ink">
                {a!.longestStreak.length}d
              </div>
              <div className="text-xs text-ink-faint mt-1">
                {a!.mostActiveMonth
                  ? `Peak: ${a!.mostActiveMonth.label}`
                  : "Consecutive active days"}
              </div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                <span>Achievements</span>
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-3xl font-bold text-ink">
                {unlocked}/{activeReport.achievements.length}
              </div>
              <div className="text-xs text-ink-faint mt-1">
                Top lang: {activeReport.analytics.languages[0]?.language ?? "—"}
              </div>
            </Card>
          </div>

          {/* Monthly Trend + Wrapped Banner */}
          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Monthly Activity
                  </h2>
                  <p className="text-xs text-ink-faint">
                    Author timestamps in {activeReport.timezoneLabel}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage("analytics")}
                >
                  Deep Analytics
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
              <MonthlyTrendChart data={a!.monthly} height={220} />
            </Card>

            <div className="rounded-2xl slide-bg-aurora p-6 text-white flex flex-col justify-between border border-white/10">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-violet-200/80 mb-2">
                  Annual Story
                </div>
                <h2 className="text-2xl font-extrabold leading-tight mb-2">
                  {activeReport.developerPersona}
                </h2>
                <p className="text-xs text-white/75 leading-relaxed">
                  Step through your full-screen animated Wrapped report with 14
                  editorial slides built from your actual Git history.
                </p>
              </div>
              <div className="flex flex-col gap-2 mt-6">
                <button
                  onClick={() => setPage("wrapped")}
                  className="w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 font-semibold text-sm hover:bg-white/90 transition"
                >
                  Launch Wrapped Experience
                </button>
                <button
                  onClick={handleDownloadWrapped}
                  disabled={downloading}
                  className="w-full py-2 px-4 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloading ? "Building ZIP..." : "Download Full Wrapped (ZIP)"}
                </button>
                <button
                  onClick={() => setExportOpen(true)}
                  className="w-full py-2 px-4 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-medium hover:bg-white/20 transition inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Summary Card
                </button>
              </div>
            </div>
          </div>

          {/* Heatmap Calendar */}
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-4">
              Activity Calendar
            </h2>
            <HeatmapCalendar daily={a!.daily} />
          </Card>
        </>
      )}
    </div>
  );
}
