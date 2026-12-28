import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, isTauriRuntime } from "../services/api";
import type {
  AnalysisProgress,
  AppInfo,
  NavPage,
  ReportSummary,
  RepositoryInfo,
  UserPreferences,
  WrappedReport,
} from "../types/models";

const defaultPreferences: UserPreferences = {
  theme: "dark",
  defaultYear: new Date().getFullYear(),
  timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
  timezoneLabel: "UTC",
  includeMerges: false,
  reducedMotion: false,
  hideRepoNamesOnExport: false,
  hideEmailsOnExport: true,
  hideAuthorsOnExport: false,
  hideFilePathsOnExport: false,
  showBrandingOnExport: true,
  onboardingCompleted: false,
};

interface AppContextValue {
  page: NavPage;
  setPage: (page: NavPage) => void;
  appInfo: AppInfo;
  preferences: UserPreferences;
  updatePreferences: (next: UserPreferences) => Promise<void>;
  repositories: RepositoryInfo[];
  refreshRepositories: () => Promise<void>;
  activeReport: WrappedReport | null;
  setActiveReport: (report: WrappedReport | null) => void;
  history: ReportSummary[];
  refreshHistory: () => Promise<void>;
  analyzing: boolean;
  progress: AnalysisProgress | null;
  runAnalysis: (repoPaths?: string[], year?: number) => Promise<WrappedReport | null>;
  cancelActiveAnalysis: () => Promise<void>;
  error: string | null;
  clearError: () => void;
  notice: string | null;
  showNotice: (msg: string) => void;
  exportOpen: boolean;
  setExportOpen: (open: boolean) => void;
  bootstrapped: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<NavPage>("home");
  const [appInfo, setAppInfo] = useState<AppInfo>({
    name: "Git Wrapped",
    version: "1.0.0",
    tagline: "Your year in code.",
    os: "desktop",
    arch: "x64",
  });
  const [preferences, setPreferences] =
    useState<UserPreferences>(defaultPreferences);
  const [repositories, setRepositories] = useState<RepositoryInfo[]>([]);
  const [activeReport, setActiveReport] = useState<WrappedReport | null>(null);
  const [history, setHistory] = useState<ReportSummary[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [bootstrapped, setBootstrapped] = useState(false);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode: "dark" | "light") => {
      root.classList.toggle("dark", mode === "dark");
    };

    if (preferences.theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      apply(mq.matches ? "dark" : "light");
      const listener = (e: MediaQueryListEvent) =>
        apply(e.matches ? "dark" : "light");
      mq.addEventListener("change", listener);
      return () => mq.removeEventListener("change", listener);
    } else {
      apply(preferences.theme);
    }
  }, [preferences.theme]);

  const refreshRepositories = useCallback(async () => {
    if (!isTauriRuntime()) return;
    const list = await api.listRepositories();
    setRepositories(list);
  }, []);

  const refreshHistory = useCallback(async () => {
    if (!isTauriRuntime()) return;
    const list = await api.listReportHistory();
    setHistory(list);
  }, []);

  // Initial load from SQLite via Tauri backend
  useEffect(() => {
    let mounted = true;
    let unlisten: (() => void) | null = null;

    async function init() {
      if (!isTauriRuntime()) {
        setBootstrapped(true);
        return;
      }

      try {
        const [info, prefs, repos, latest, hist] = await Promise.all([
          api.getAppInfo(),
          api.getPreferences(),
          api.listRepositories(),
          api.getLatestReport(),
          api.listReportHistory(),
        ]);

        if (!mounted) return;
        setAppInfo(info);
        setPreferences(prefs);
        setRepositories(repos);
        setActiveReport(latest);
        setHistory(hist);

        if (!prefs.onboardingCompleted && repos.length === 0) {
          setPage("welcome");
        } else {
          setPage("home");
        }

        unlisten = await api.onAnalysisProgress((p) => {
          if (!mounted) return;
          setProgress(p);
        });
      } catch (e) {
        if (mounted) {
          setError(String(e));
        }
      } finally {
        if (mounted) setBootstrapped(true);
      }
    }

    init();
    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, []);

  const updatePreferences = useCallback(async (next: UserPreferences) => {
    setPreferences(next);
    if (isTauriRuntime()) {
      await api.savePreferences(next);
    }
  }, []);

  const runAnalysis = useCallback(
    async (repoPaths?: string[], year?: number): Promise<WrappedReport | null> => {
      if (!isTauriRuntime()) {
        setError("Analysis requires the Git Wrapped desktop runtime.");
        return null;
      }

      const targets =
        repoPaths && repoPaths.length > 0
          ? repoPaths
          : repositories
              .filter((r) => r.isValid && r.selected && !r.excluded)
              .map((r) => r.path);

      if (targets.length === 0) {
        setError("Select at least one valid repository before starting analysis.");
        return null;
      }

      setError(null);
      setAnalyzing(true);
      setProgress({
        jobId: "",
        stage: "starting",
        repoName: "",
        repoIndex: 0,
        totalRepos: targets.length,
        commitsProcessed: 0,
        message: "Preparing local analysis...",
        percent: 2,
        cancelled: false,
      });

      try {
        const targetYear = year ?? preferences.defaultYear;
        const report = await api.startAnalysis({
          repoPaths: targets,
          year: targetYear,
          timezoneOffsetMinutes: preferences.timezoneOffsetMinutes,
          timezoneLabel: preferences.timezoneLabel,
          includeMerges: preferences.includeMerges,
          authorFilter: null,
          comparePreviousYear: true,
        });
        setActiveReport(report);
        await Promise.all([refreshHistory(), refreshRepositories()]);
        if (!preferences.onboardingCompleted) {
          await updatePreferences({ ...preferences, onboardingCompleted: true });
        }
        showNotice(`Analysis complete for ${report.year}!`);
        return report;
      } catch (e) {
        const msg = String(e);
        if (!msg.toLowerCase().includes("cancel")) {
          setError(msg);
        } else {
          showNotice("Analysis cancelled.");
        }
        return null;
      } finally {
        setAnalyzing(false);
        setProgress(null);
      }
    },
    [
      preferences,
      repositories,
      refreshHistory,
      refreshRepositories,
      showNotice,
      updatePreferences,
    ]
  );

  const cancelActiveAnalysis = useCallback(async () => {
    if (progress?.jobId && isTauriRuntime()) {
      await api.cancelAnalysis(progress.jobId);
    }
  }, [progress]);

  return (
    <AppContext.Provider
      value={{
        page,
        setPage,
        appInfo,
        preferences,
        updatePreferences,
        repositories,
        refreshRepositories,
        activeReport,
        setActiveReport,
        history,
        refreshHistory,
        analyzing,
        progress,
        runAnalysis,
        cancelActiveAnalysis,
        error,
        clearError: () => setError(null),
        notice,
        showNotice,
        exportOpen,
        setExportOpen,
        bootstrapped,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
