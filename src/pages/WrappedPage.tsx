import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Flame,
  List,
  Palette,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { AnimatedCounter } from "../animations/AnimatedCounter";
import { HeatmapCalendar } from "../charts/HeatmapCalendar";
import {
  HourDistributionChart,
  WeekdayBarChart,
} from "../charts/AnalyticsCharts";
import { Button, EmptyState } from "../components/UI";
import { useApp } from "../stores/AppContext";
import { downloadCompleteWrappedBundle } from "../studio/downloadWrapped";
import { formatBytes, formatHourLabel, formatNumber, rarityMeta } from "../utils/format";

export function WrappedPage() {
  const { activeReport, preferences, setPage, setExportOpen, showNotice } = useApp();
  const [slideIdx, setSlideIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleDownloadAll = async () => {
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

  const slides = activeReport?.slides ?? [];
  const current = slides[slideIdx];
  const reduced = preferences.reducedMotion;

  useEffect(() => {
    setSlideIdx(0);
  }, [activeReport?.id]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSlideIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "Escape") {
        setPage("home");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length, setPage]);

  if (!activeReport || slides.length === 0) {
    return (
      <EmptyState
        icon={<Sparkles className="w-7 h-7" />}
        title="No Wrapped story yet"
        description="Analyze one or more local Git repositories first to unlock your full-screen annual story."
        action={
          <Button variant="primary" onClick={() => setPage("repositories")}>
            Add Repositories
          </Button>
        }
      />
    );
  }

  const { analytics, achievements, comparison } = activeReport;
  const g = analytics.general;
  const a = analytics.activity;
  const unlocked = achievements.filter((x) => x.unlocked);

  const renderSlideBody = () => {
    if (!current) return null;

    switch (current.id) {
      case "intro":
        return (
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold tracking-[0.2em] uppercase text-violet-200 mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              Git Wrapped {activeReport.year}
            </div>
            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-white mb-5 leading-[1.05]">
              Your year
              <br />
              <span className="gradient-text">in code.</span>
            </h1>
            <p className="text-lg text-white/75">
              {g.totalRepositories} local repositor
              {g.totalRepositories === 1 ? "y" : "ies"} analyzed offline.
              Let&apos;s relive what you built.
            </p>
          </div>
        );

      case "year-in-code":
        return (
          <div className="text-center max-w-3xl mx-auto">
            <div className="text-sm font-bold uppercase tracking-[0.22em] text-orange-300 mb-4">
              {activeReport.year} Snapshot
            </div>
            <h2 className="text-4xl md:text-6xl font-extrabold text-white mb-8">
              Every commit left a mark.
            </h2>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                <div className="text-3xl md:text-4xl font-extrabold text-white">
                  <AnimatedCounter value={g.activeDays} reducedMotion={reduced} />
                </div>
                <div className="text-xs text-white/70 mt-1">Active Days</div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                <div className="text-3xl md:text-4xl font-extrabold text-emerald-300">
                  +<AnimatedCounter value={g.totalAdditions} reducedMotion={reduced} />
                </div>
                <div className="text-xs text-white/70 mt-1">Lines Added</div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                <div className="text-3xl md:text-4xl font-extrabold text-rose-300">
                  -<AnimatedCounter value={g.totalDeletions} reducedMotion={reduced} />
                </div>
                <div className="text-xs text-white/70 mt-1">Lines Removed</div>
              </div>
            </div>
          </div>
        );

      case "total-commits":
        return (
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-sm font-bold uppercase tracking-[0.2em] text-violet-300 mb-4">
              You shipped
            </div>
            <div className="text-7xl md:text-9xl font-black tracking-tight text-white mb-4">
              <AnimatedCounter value={g.totalCommits} reducedMotion={reduced} />
            </div>
            <div className="text-2xl font-bold text-white/90 mb-3">
              commits in {activeReport.year}
            </div>
            <p className="text-base text-white/75">
              {activeReport.narrativeHeadline ||
                `That's an average of ${g.averageCommitsPerActiveDay.toFixed(1)} commits per active day across ${g.activeMonths} active months.`}
            </p>
          </div>
        );

      case "calendar":
        return (
          <div className="w-full max-w-4xl mx-auto">
            <div className="text-center mb-6">
              <div className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300 mb-2">
                Your Rhythm
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold text-white">
                {g.activeDays} days in the flow
              </h2>
            </div>
            <div className="rounded-3xl bg-black/35 border border-white/15 p-6 backdrop-blur">
              <HeatmapCalendar daily={a.daily} darkOverlay />
            </div>
          </div>
        );

      case "most-active-month":
        return (
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-orange-300 mb-3">
              Peak Momentum
            </div>
            <h2 className="text-5xl md:text-7xl font-black text-white mb-4">
              {a.mostActiveMonth?.label}
            </h2>
            <p className="text-xl text-white/80">
              {activeReport.peakMonthNarrative ||
                `was your biggest month with ${formatNumber(a.mostActiveMonth?.commits ?? 0)} commits (${a.mostActiveMonth?.percentage.toFixed(1)}% of your year).`}
            </p>
          </div>
        );

      case "most-active-weekday":
        return (
          <div className="w-full max-w-3xl mx-auto text-center">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300 mb-2">
              Power Weekday
            </div>
            <h2 className="text-4xl md:text-6xl font-extrabold text-white mb-2">
              {a.mostActiveWeekday?.label}
            </h2>
            <p className="text-sm text-white/75 mb-6">
              {a.weekendPercentage.toFixed(1)}% of your commits happened on weekends.
            </p>
            <div className="rounded-3xl bg-black/30 border border-white/15 p-5">
              <WeekdayBarChart data={a.weekdayDistribution} height={220} />
            </div>
          </div>
        );

      case "streak":
        return (
          <div className="text-center max-w-2xl mx-auto">
            <Flame className="w-16 h-16 text-amber-400 mx-auto mb-4" />
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300 mb-2">
              Unstoppable Streak
            </div>
            <div className="text-7xl md:text-9xl font-black text-white mb-2">
              <AnimatedCounter
                value={a.longestStreak.length}
                reducedMotion={reduced}
              />
            </div>
            <div className="text-2xl font-bold text-white/90 mb-3">
              consecutive active days
            </div>
            {a.longestStreak.startDate && a.longestStreak.endDate && (
              <p className="text-sm text-white/70">
                From {a.longestStreak.startDate} to {a.longestStreak.endDate}
              </p>
            )}
          </div>
        );

      case "hours":
        return (
          <div className="w-full max-w-3xl mx-auto text-center">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-300 mb-2">
              Commit Clock • {activeReport.timezoneLabel}
            </div>
            <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-2">
              Peak hour:{" "}
              {a.mostActiveHour ? formatHourLabel(a.mostActiveHour.label) : "—"}
            </h2>
            <p className="text-xs text-white/65 mb-6">
              Based strictly on commit author timestamps. Commits do not measure hours worked.
            </p>
            <div className="rounded-3xl bg-black/30 border border-white/15 p-5">
              <HourDistributionChart data={a.hourDistribution} height={220} />
            </div>
          </div>
        );

      case "languages":
        return (
          <div className="w-full max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <div className="text-xs font-bold uppercase tracking-[0.22em] text-pink-300 mb-2">
                Your Toolkit
              </div>
              <h2 className="text-4xl md:text-5xl font-extrabold text-white">
                Top Languages
              </h2>
            </div>
            <div className="space-y-4">
              {analytics.languages.slice(0, 6).map((l, i) => (
                <div key={l.language} className="space-y-1.5">
                  <div className="flex justify-between items-baseline text-white">
                    <span className="text-lg font-bold flex items-center gap-2.5">
                      <span className="text-xs text-white/50">#{i + 1}</span>
                      {l.language}
                    </span>
                    <span className="text-sm font-semibold text-white/80">
                      {l.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      initial={reduced ? undefined : { width: 0 }}
                      animate={{ width: `${Math.max(4, l.percentage)}%` }}
                      transition={{ duration: 0.7, delay: i * 0.08 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: l.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case "repositories":
        return (
          <div className="w-full max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <div className="text-xs font-bold uppercase tracking-[0.22em] text-sky-300 mb-2">
                Home Base
              </div>
              <h2 className="text-4xl md:text-5xl font-extrabold text-white">
                Most Active Repositories
              </h2>
            </div>
            <div className="space-y-3">
              {analytics.repositories.slice(0, 5).map((r, i) => (
                <div
                  key={r.path}
                  className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/15 px-5 py-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="text-2xl font-black text-white/40">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-lg font-bold text-white truncate">
                        {r.name}
                      </div>
                      <div className="text-xs text-white/65">
                        {r.activeDays} active days • {r.topLanguage ?? "Mixed"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-extrabold text-white">
                      {formatNumber(r.commits)}
                    </div>
                    <div className="text-[11px] text-white/65">commits</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case "files":
        return (
          <div className="w-full max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <div className="text-xs font-bold uppercase tracking-[0.22em] text-slate-300 mb-2">
                Well-Trodden Paths
              </div>
              <h2 className="text-4xl md:text-5xl font-extrabold text-white">
                Most Modified Files
              </h2>
            </div>
            <div className="space-y-2.5">
              {analytics.topFiles.slice(0, 6).map((f) => (
                <div
                  key={`${f.repoName}:${f.path}`}
                  className="flex items-center justify-between gap-4 rounded-xl bg-white/10 border border-white/15 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-sm text-white truncate">
                      {f.path}
                    </div>
                    <div className="text-[11px] text-white/60">{f.repoName}</div>
                  </div>
                  <span className="text-sm font-bold text-violet-200 shrink-0">
                    {f.commits} commits
                  </span>
                </div>
              ))}
            </div>
          </div>
        );

      case "achievements":
        return (
          <div className="w-full max-w-3xl mx-auto text-center">
            <Trophy className="w-12 h-12 text-amber-300 mx-auto mb-3" />
            <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-2">
              {unlocked.length} Achievements Unlocked
            </h2>
            <p className="text-sm text-white/70 mb-6">
              Reproducible milestones earned from your commit history.
            </p>
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 text-left">
              {unlocked.slice(0, 6).map((ach) => (
                <div
                  key={ach.id}
                  className="rounded-2xl bg-white/10 border border-white/15 p-4"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-bold text-white">
                      {ach.name}
                    </span>
                  </div>
                  <span
                    className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mb-2 ${
                      rarityMeta(ach.rarity).classes
                    }`}
                  >
                    {rarityMeta(ach.rarity).label}
                  </span>
                  <p className="text-[11px] text-white/70">{ach.description}</p>
                </div>
              ))}
            </div>
          </div>
        );

      case "comparison":
        return comparison ? (
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-teal-300 mb-3">
              {comparison.previousYear} vs {activeReport.year}
            </div>
            <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-4">
              {comparison.summary}
            </h2>
            <div className="grid grid-cols-2 gap-4 mt-8">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-5">
                <div className="text-xs text-white/65 mb-1">
                  {comparison.previousYear}
                </div>
                <div className="text-4xl font-extrabold text-white/80">
                  {formatNumber(comparison.previousCommits)}
                </div>
                <div className="text-xs text-white/60 mt-1">
                  {comparison.previousActiveDays} active days
                </div>
              </div>
              <div className="rounded-2xl bg-white/15 border border-teal-300/40 p-5">
                <div className="text-xs text-teal-200 mb-1">
                  {activeReport.year}
                </div>
                <div className="text-4xl font-extrabold text-white">
                  {formatNumber(comparison.currentCommits)}
                </div>
                <div className="text-xs text-white/80 mt-1">
                  {comparison.currentActiveDays} active days
                </div>
              </div>
            </div>
          </div>
        ) : null;

      case "summary":
      default:
        return (
          <div className="w-full max-w-xl mx-auto rounded-3xl bg-black/40 border border-white/20 p-8 backdrop-blur-xl shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-violet-300 mb-2">
              {activeReport.year} Developer Persona
            </div>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-2">
              {activeReport.developerPersona}
            </h2>
            <p className="text-sm text-white/75 mb-4">
              {activeReport.developerPersonaDescription}
            </p>
            {(activeReport.personaReasons ?? []).length > 0 && (
              <div className="mb-5 space-y-1 text-xs text-white/65">
                {activeReport.personaReasons!.map((r, i) => (
                  <div key={i}>• {r}</div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-[11px] text-white/60">COMMITS</div>
                <div className="text-2xl font-extrabold text-white">
                  {formatNumber(g.totalCommits)}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-[11px] text-white/60">ACTIVE DAYS</div>
                <div className="text-2xl font-extrabold text-white">
                  {formatNumber(g.activeDays)}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-[11px] text-white/60">LONGEST STREAK</div>
                <div className="text-2xl font-extrabold text-white">
                  {a.longestStreak.length} days
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-3.5">
                <div className="text-[11px] text-white/60">TOP LANGUAGE</div>
                <div className="text-2xl font-extrabold text-white truncate">
                  {analytics.languages[0]?.language ?? "—"}
                </div>
              </div>
            </div>
            <div className="space-y-2.5">
              <button
                onClick={handleDownloadAll}
                disabled={downloading}
                className="w-full py-3 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-white/90 disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                {downloading ? "Building Wrapped ZIP..." : "Download Full Wrapped (ZIP)"}
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setExportOpen(true)}
                  className="py-2.5 rounded-xl bg-white/15 border border-white/25 text-white font-semibold text-xs hover:bg-white/25 transition inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  Quick Export
                </button>
                <button
                  onClick={() => setPage("studio")}
                  className="py-2.5 rounded-xl bg-white/15 border border-white/25 text-white font-semibold text-xs hover:bg-white/25 transition inline-flex items-center justify-center gap-2"
                >
                  <Palette className="w-3.5 h-3.5" />
                  Export Studio
                </button>
              </div>
            </div>
            <div className="text-center text-[11px] text-white/45 mt-4">
              Git Wrapped • Your year in code
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col justify-between slide-bg-${
        current?.theme ?? "aurora"
      } text-white select-none`}
    >
      {/* Top Bar: Progress segments & Exit */}
      <div className="p-5 flex items-center gap-4">
        <div className="flex-1 flex gap-1.5">
          {slides.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setSlideIdx(i)}
              aria-label={`Go to slide ${i + 1}: ${s.title}`}
              className="h-1.5 flex-1 rounded-full bg-white/20 overflow-hidden"
            >
              <div
                className={`h-full rounded-full bg-white transition-all duration-300 ${
                  i <= slideIdx ? "w-full" : "w-0"
                }`}
              />
            </button>
          ))}
        </div>
        <button
          onClick={() => setDrawerOpen((o) => !o)}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
          aria-label="Toggle slide list"
          title="Slide navigation"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          onClick={() => setSlideIdx(0)}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
          aria-label="Replay presentation"
          title="Replay"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={() => setPage("home")}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
          aria-label="Exit Wrapped story"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {drawerOpen && (
        <div className="absolute right-5 top-16 z-50 w-64 max-h-[70vh] overflow-y-auto rounded-2xl bg-black/80 border border-white/15 backdrop-blur-xl p-2 space-y-1">
          {slides.map((s, i) => (
            <button
              key={s.id}
              onClick={() => {
                setSlideIdx(i);
                setDrawerOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition ${
                i === slideIdx
                  ? "bg-white text-slate-900 font-bold"
                  : "text-white/75 hover:bg-white/10"
              }`}
            >
              {i + 1}. {s.title}
            </button>
          ))}
        </div>
      )}

      {/* Main Slide Canvas */}
      <div className="flex-1 flex items-center justify-center px-6 md:px-14 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={current?.id}
            initial={reduced ? undefined : { opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -16, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.35, ease: "easeOut" }}
            className="w-full"
          >
            {renderSlideBody()}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Controls */}
      <div className="p-5 flex items-center justify-between">
        <button
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          disabled={slideIdx === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-sm font-medium transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Previous
        </button>
        <div className="text-xs text-white/60 font-medium">
          {slideIdx + 1} / {slides.length} • Use arrow keys
        </div>
        <button
          onClick={() =>
            slideIdx < slides.length - 1
              ? setSlideIdx((i) => i + 1)
              : setExportOpen(true)
          }
          className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white text-slate-900 hover:bg-white/90 text-sm font-bold transition"
        >
          {slideIdx < slides.length - 1 ? (
            <>
              Next
              <ArrowRight className="w-4 h-4" />
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              Export
            </>
          )}
        </button>
      </div>
    </div>
  );
}
