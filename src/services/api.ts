import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  AnalysisConfig,
  AnalysisProgress,
  AppInfo,
  BatchExportRequest,
  CloneProgress,
  ExportRequest,
  ExportResult,
  GitHubRepoItem,
  OnlineImportRequest,
  OnlineImportResult,
  ReportSummary,
  RepositoryInfo,
  RepositoryValidationResult,
  UserPreferences,
  WrappedReport,
} from "../types/models";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const api = {
  getAppInfo: () => invoke<AppInfo>("get_app_info"),
  getPreferences: () => invoke<UserPreferences>("get_preferences"),
  savePreferences: (prefs: UserPreferences) =>
    invoke<void>("save_preferences", { prefs }),
  listRepositories: () => invoke<RepositoryInfo[]>("list_repositories"),
  addRepositories: (paths: string[]) =>
    invoke<RepositoryInfo[]>("add_repositories", { paths }),
  scanFolderForRepositories: (folderPath: string, maxDepth = 4) =>
    invoke<RepositoryInfo[]>("scan_folder_for_repositories", {
      folderPath,
      maxDepth,
    }),
  validateRepositoryPath: (path: string) =>
    invoke<RepositoryValidationResult>("validate_repository_path", { path }),
  updateRepositoryFlags: (path: string, excluded: boolean, selected: boolean) =>
    invoke<RepositoryInfo | null>("update_repository_flags", {
      path,
      excluded,
      selected,
    }),
  refreshRepository: (path: string) =>
    invoke<RepositoryInfo>("refresh_repository", { path }),
  removeRepository: (path: string) =>
    invoke<void>("remove_repository", { path }),
  startAnalysis: (config: AnalysisConfig) =>
    invoke<WrappedReport>("start_analysis", { config }),
  cancelAnalysis: (jobId: string) =>
    invoke<boolean>("cancel_analysis", { jobId }),
  listReportHistory: () => invoke<ReportSummary[]>("list_report_history"),
  getReport: (id: string) => invoke<WrappedReport | null>("get_report", { id }),
  getLatestReport: () => invoke<WrappedReport | null>("get_latest_report"),
  deleteReport: (id: string) => invoke<void>("delete_report", { id }),
  exportWrappedReport: (request: ExportRequest) =>
    invoke<ExportResult>("export_wrapped_report", { request }),
  exportBatchZip: (request: BatchExportRequest) =>
    invoke<ExportResult>("export_batch_zip_command", { request }),
  importOnlineRepository: (request: OnlineImportRequest) =>
    invoke<OnlineImportResult>("import_online_repository", { request }),
  analyzeRemoteGitHub: (params: {
    url: string;
    year: number;
    token: string | null;
    timezoneOffsetMinutes: number;
    timezoneLabel: string;
    includeMerges: boolean;
  }) =>
    invoke<{
      report: WrappedReport;
      diagnostics: {
        provider: string;
        owner: string;
        repo: string;
        lastHttpStatus: number;
        responseTimeMs: number;
        pagesFetched: number;
        commitsRetrieved: number;
        uniqueCommits: number;
        rateLimitRemaining: string | null;
        rateLimitLimit: string | null;
        cacheHit: boolean;
        endpointsQueried: string[];
        notes: string[];
      };
    }>("analyze_remote_github", params),
  discoverGitHubProfile: (usernameOrUrl: string, token: string | null) =>
    invoke<
      {
        name: string;
        fullName: string;
        htmlUrl: string;
        description: string | null;
        language: string | null;
        stargazersCount: number;
        fork: boolean;
        isPrivate: boolean;
        pushedAt: string | null;
      }[]
    >("discover_github_profile", { usernameOrUrl, token }),
  analyzeRemoteGitHubBatch: (params: {
    urls: string[];
    year: number;
    token: string | null;
    timezoneOffsetMinutes: number;
    timezoneLabel: string;
    includeMerges: boolean;
  }) =>
    invoke<{
      report: WrappedReport;
      diagnostics: {
        provider: string;
        owner: string;
        repo: string;
        lastHttpStatus: number;
        responseTimeMs: number;
        pagesFetched: number;
        commitsRetrieved: number;
        uniqueCommits: number;
        rateLimitRemaining: string | null;
        rateLimitLimit: string | null;
        cacheHit: boolean;
        endpointsQueried: string[];
        notes: string[];
      };
    }>("analyze_remote_github_batch", params),
  deleteImportedDirectory: (path: string) =>
    invoke<void>("delete_imported_directory", { path }),
  clearApplicationData: () => invoke<void>("clear_application_data"),

  onAnalysisProgress: (
    handler: (progress: AnalysisProgress) => void
  ): Promise<UnlistenFn> => {
    return listen<AnalysisProgress>("analysis://progress", (event) => {
      handler(event.payload);
    });
  },

  onCloneProgress: (
    handler: (progress: CloneProgress) => void
  ): Promise<UnlistenFn> => {
    return listen<CloneProgress>("clone://progress", (event) => {
      handler(event.payload);
    });
  },

  discoverGitHubProfileRepos: async (username: string): Promise<GitHubRepoItem[]> => {
    const clean = username.trim().replace(/^@/, "");
    if (!clean) throw new Error("Enter a GitHub username.");
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(clean)}/repos?per_page=100&sort=updated`,
      { headers: { Accept: "application/vnd.github+json" } }
    );
    if (!res.ok) {
      if (res.status === 404) throw new Error(`GitHub user '${clean}' was not found.`);
      if (res.status === 403) throw new Error("GitHub API rate limit reached. Try importing a single repository URL directly.");
      throw new Error(`Could not fetch repositories (HTTP ${res.status}).`);
    }
    const data = (await res.json()) as GitHubRepoItem[];
    return data.filter((r) => Boolean(r.clone_url));
  },

  pickFolder: async (title = "Select folder", multiple = false): Promise<string[]> => {
    const selected = await open({
      directory: true,
      multiple,
      title,
    });
    if (!selected) return [];
    return Array.isArray(selected) ? selected : [selected];
  },

  pickSavePath: async (defaultName: string, extension: string): Promise<string | null> => {
    const selected = await save({
      defaultPath: defaultName,
      filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
    });
    return selected ?? null;
  },
};
