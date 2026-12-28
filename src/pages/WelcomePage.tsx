import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FolderGit2,
  FolderSearch,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import type { RepositoryInfo } from "../types/models";
import { Button } from "../components/UI";

export function WelcomePage() {
  const {
    preferences,
    updatePreferences,
    refreshRepositories,
    runAnalysis,
    setPage,
    showNotice,
  } = useApp();

  const [step, setStep] = useState<"intro" | "select" | "validate">("intro");
  const [selectedRepos, setSelectedRepos] = useState<RepositoryInfo[]>([]);
  const [year, setYear] = useState<number>(preferences.defaultYear);
  const [scanning, setScanning] = useState(false);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear - i);

  const handleAddRepos = async () => {
    const folders = await api.pickFolder("Select one or more Git repositories", true);
    if (folders.length === 0) return;
    setScanning(true);
    try {
      const added = await api.addRepositories(folders);
      setSelectedRepos((prev) => {
        const map = new Map(prev.map((r) => [r.path.toLowerCase(), r]));
        for (const r of added) map.set(r.path.toLowerCase(), r);
        return Array.from(map.values());
      });
      await refreshRepositories();
      setStep("validate");
    } finally {
      setScanning(false);
    }
  };

  const handleScanFolder = async () => {
    const folders = await api.pickFolder("Scan parent folder for Git repositories", false);
    if (folders.length === 0) return;
    setScanning(true);
    try {
      const found = await api.scanFolderForRepositories(folders[0], 4);
      if (found.length === 0) {
        showNotice("No Git repositories found inside that folder.");
        return;
      }
      const validPaths = found.filter((r) => r.isValid).map((r) => r.path);
      if (validPaths.length > 0) {
        await api.addRepositories(validPaths);
        await refreshRepositories();
      }
      setSelectedRepos(found);
      setStep("validate");
    } finally {
      setScanning(false);
    }
  };

  const toggleRepo = (path: string) => {
    setSelectedRepos((prev) =>
      prev.map((r) => (r.path === path ? { ...r, selected: !r.selected } : r))
    );
  };

  const handleStartAnalysis = async () => {
    const targets = selectedRepos
      .filter((r) => r.isValid && r.selected)
      .map((r) => r.path);
    if (targets.length === 0) return;
    await updatePreferences({
      ...preferences,
      defaultYear: year,
      onboardingCompleted: true,
    });
    const report = await runAnalysis(targets, year);
    if (report) {
      setPage("wrapped");
    }
  };

  const skipToApp = async () => {
    await updatePreferences({ ...preferences, onboardingCompleted: true });
    setPage("home");
  };

  return (
    <div className="h-full w-full relative overflow-y-auto bg-surface flex items-center justify-center p-6">
      {/* Ambient background orbs */}
      <div className="hero-orb w-[420px] h-[420px] bg-violet-600 -top-24 -left-24" />
      <div className="hero-orb w-[380px] h-[380px] bg-fuchsia-600 bottom-0 right-0" />

      <div className="relative z-10 w-full max-w-2xl rounded-3xl glass-panel p-8 md:p-10 shadow-2xl">
        {/* Step 1: Intro */}
        {step === "intro" && (
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400 flex items-center justify-center shadow-glow">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400 mb-3">
              Welcome to
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-ink mb-3">
              Git <span className="gradient-text">Wrapped</span>
            </h1>
            <p className="text-base text-ink-muted max-w-md mx-auto mb-8">
              Your year in code. Turn your local Git history into an interactive,
              editorial annual report you can explore and share privately.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 text-left mb-8">
              <div className="rounded-2xl bg-surface-subtle/60 border border-line p-4">
                <ShieldCheck className="w-5 h-5 text-emerald-400 mb-2" />
                <div className="text-sm font-semibold text-ink mb-1">
                  100% Local &amp; Read-Only
                </div>
                <p className="text-xs text-ink-muted">
                  Analysis runs entirely on your computer. Repositories are never
                  modified, and nothing is uploaded.
                </p>
              </div>
              <div className="rounded-2xl bg-surface-subtle/60 border border-line p-4">
                <Lock className="w-5 h-5 text-violet-400 mb-2" />
                <div className="text-sm font-semibold text-ink mb-1">
                  No Account Required
                </div>
                <p className="text-xs text-ink-muted">
                  Works completely offline with zero subscriptions, telemetry, or
                  mandatory logins.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button variant="primary" size="lg" onClick={() => setStep("select")}>
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="lg" onClick={skipToApp}>
                Explore App First
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Select Repositories */}
        {step === "select" && (
          <div>
            <h2 className="text-2xl font-bold text-ink mb-2">
              Choose your repositories
            </h2>
            <p className="text-sm text-ink-muted mb-6">
              Select a single Git repository, pick multiple repositories, or scan a
              workspace folder to discover nested projects automatically.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mb-6">
              <button
                onClick={handleAddRepos}
                disabled={scanning}
                className="text-left rounded-2xl border border-line bg-surface-subtle/50 hover:border-violet-500/60 hover:bg-violet-500/10 p-5 transition group"
              >
                <FolderGit2 className="w-7 h-7 text-violet-400 mb-3 group-hover:scale-110 transition-transform" />
                <div className="text-base font-semibold text-ink mb-1">
                  Select Repositories
                </div>
                <p className="text-xs text-ink-muted">
                  Pick one or more local repository folders directly.
                </p>
              </button>

              <button
                onClick={handleScanFolder}
                disabled={scanning}
                className="text-left rounded-2xl border border-line bg-surface-subtle/50 hover:border-fuchsia-500/60 hover:bg-fuchsia-500/10 p-5 transition group"
              >
                <FolderSearch className="w-7 h-7 text-fuchsia-400 mb-3 group-hover:scale-110 transition-transform" />
                <div className="text-base font-semibold text-ink mb-1">
                  Scan a Folder
                </div>
                <p className="text-xs text-ink-muted">
                  Recursively discover Git repositories inside a parent directory.
                </p>
              </button>
            </div>

            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep("intro")}>
                Back
              </Button>
              <Button variant="ghost" onClick={skipToApp}>
                Skip for now
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Validate & Pick Year */}
        {step === "validate" && (
          <div>
            <h2 className="text-2xl font-bold text-ink mb-1">
              Validate &amp; choose reporting year
            </h2>
            <p className="text-sm text-ink-muted mb-5">
              Review detected repositories below. Uncheck any you want to skip.
            </p>

            <div className="max-h-56 overflow-y-auto space-y-2 mb-5 pr-1">
              {selectedRepos.map((repo) => (
                <label
                  key={repo.path}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition cursor-pointer ${
                    repo.isValid
                      ? "border-line bg-surface-subtle/40 hover:bg-surface-subtle/70"
                      : "border-rose-500/30 bg-rose-500/5 opacity-80"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={!repo.isValid}
                    checked={repo.isValid && repo.selected}
                    onChange={() => toggleRepo(repo.path)}
                    className="rounded accent-violet-500"
                  />
                  {repo.isValid ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-ink truncate">
                      {repo.name}
                      {repo.isEmpty && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                          Empty
                        </span>
                      )}
                      {repo.isShallow && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400">
                          Shallow
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-ink-faint truncate">
                      {repo.validationError ?? repo.path}
                    </div>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface-subtle/50 border border-line p-4 mb-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Reporting Year
                </div>
                <div className="text-xs text-ink-faint mt-0.5">
                  We&apos;ll also compare against {year - 1} if history exists.
                </div>
              </div>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-xl bg-surface-elevated border border-line px-4 py-2 text-sm font-semibold text-ink"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={() => setStep("select")}>
                Add More
              </Button>
              <Button
                variant="primary"
                size="lg"
                disabled={!selectedRepos.some((r) => r.isValid && r.selected)}
                onClick={handleStartAnalysis}
              >
                <Sparkles className="w-4 h-4" />
                Generate My Wrapped
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
