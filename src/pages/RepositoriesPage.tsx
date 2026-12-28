import { useState } from "react";
import {
  CheckCircle2,
  FolderGit2,
  FolderPlus,
  FolderSearch,
  Globe,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { OnlineImportModal } from "../components/OnlineImportModal";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import { formatRelativeDate } from "../utils/format";
import { Button, Card, EmptyState } from "../components/UI";

export function RepositoriesPage() {
  const {
    repositories,
    refreshRepositories,
    runAnalysis,
    setPage,
    showNotice,
  } = useApp();
  const [busy, setBusy] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);

  const handleAddRepos = async () => {
    const folders = await api.pickFolder("Select Git repository folder(s)", true);
    if (folders.length === 0) return;
    setBusy(true);
    try {
      const results = await api.addRepositories(folders);
      const valid = results.filter((r) => r.isValid).length;
      const invalid = results.length - valid;
      await refreshRepositories();
      showNotice(
        invalid > 0
          ? `Added ${valid} repository(ies); ${invalid} path(s) were not valid Git repos.`
          : `Added ${valid} repository(ies).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleScanFolder = async () => {
    const folders = await api.pickFolder(
      "Select parent folder to scan for Git repositories",
      false
    );
    if (folders.length === 0) return;
    setBusy(true);
    try {
      const found = await api.scanFolderForRepositories(folders[0], 4);
      const validPaths = found.filter((r) => r.isValid).map((r) => r.path);
      if (validPaths.length > 0) {
        await api.addRepositories(validPaths);
        await refreshRepositories();
        showNotice(`Discovered and added ${validPaths.length} repository(ies).`);
      } else {
        showNotice("No valid Git repositories found in that folder.");
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleSelected = async (path: string, excluded: boolean, selected: boolean) => {
    await api.updateRepositoryFlags(path, excluded, !selected);
    await refreshRepositories();
  };

  const toggleExcluded = async (path: string, excluded: boolean, selected: boolean) => {
    await api.updateRepositoryFlags(path, !excluded, selected);
    await refreshRepositories();
  };

  const handleRefresh = async (path: string) => {
    await api.refreshRepository(path);
    await refreshRepositories();
    showNotice("Repository metadata refreshed.");
  };

  const handleRemove = async (path: string, name: string) => {
    await api.removeRepository(path);
    await refreshRepositories();
    showNotice(`Removed '${name}' from Git Wrapped (files on disk untouched).`);
  };

  const selectedCount = repositories.filter(
    (r) => r.isValid && r.selected && !r.excluded
  ).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400 mb-1">
            Repositories
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Manage Repositories
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Git Wrapped only reads repository metadata and commit history. Actual
            files are never modified or deleted.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setOnlineOpen(true)} disabled={busy}>
            <Globe className="w-4 h-4" />
            Import Online
          </Button>
          <Button variant="secondary" onClick={handleAddRepos} disabled={busy}>
            <FolderPlus className="w-4 h-4" />
            Add Repository
          </Button>
          <Button variant="secondary" onClick={handleScanFolder} disabled={busy}>
            <FolderSearch className="w-4 h-4" />
            Scan Folder
          </Button>
          <Button
            variant="primary"
            disabled={selectedCount === 0}
            onClick={async () => {
              const r = await runAnalysis();
              if (r) setPage("home");
            }}
          >
            <Play className="w-4 h-4" />
            Analyze Selected ({selectedCount})
          </Button>
        </div>
      </header>

      {repositories.length === 0 ? (
        <EmptyState
          icon={<FolderGit2 className="w-7 h-7" />}
          title="No repositories registered"
          description="Add individual Git repositories or recursively scan a workspace folder to discover all of your local projects."
          action={
            <div className="flex gap-3">
              <Button variant="primary" onClick={handleScanFolder}>
                <FolderSearch className="w-4 h-4" />
                Scan Projects Folder
              </Button>
              <Button variant="secondary" onClick={handleAddRepos}>
                <FolderPlus className="w-4 h-4" />
                Add Single Repo
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {repositories.map((repo) => (
            <Card
              key={repo.path}
              className={`flex flex-wrap items-center gap-4 transition ${
                repo.excluded ? "opacity-55" : ""
              }`}
            >
              <input
                type="checkbox"
                checked={repo.selected && !repo.excluded}
                disabled={repo.excluded || !repo.isValid}
                onChange={() =>
                  toggleSelected(repo.path, repo.excluded, repo.selected)
                }
                className="w-4 h-4 accent-violet-500 rounded"
                aria-label={`Select ${repo.name}`}
              />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {repo.name}
                  </span>
                  {repo.defaultBranch && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-surface-subtle border border-line text-ink-muted">
                      {repo.defaultBranch}
                    </span>
                  )}
                  {repo.isEmpty && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400">
                      Empty
                    </span>
                  )}
                  {repo.isShallow && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-400">
                      Shallow
                    </span>
                  )}
                  {repo.excluded && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-500/15 text-ink-muted">
                      Excluded
                    </span>
                  )}
                </div>
                <div className="text-xs text-ink-faint truncate mt-1">
                  {repo.path}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-muted mt-1.5">
                  <span>
                    Commits est.:{" "}
                    <strong className="text-ink">
                      {repo.commitCountEstimate?.toLocaleString() ?? "—"}
                    </strong>
                  </span>
                  <span>
                    Last commit:{" "}
                    <strong className="text-ink">
                      {formatRelativeDate(repo.lastCommitAt)}
                    </strong>
                  </span>
                  <span>
                    Last analyzed:{" "}
                    <strong className="text-ink">
                      {formatRelativeDate(repo.lastAnalyzedAt)}
                    </strong>
                  </span>
                  {repo.isValid && (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="w-3 h-3" /> Valid
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    toggleExcluded(repo.path, repo.excluded, repo.selected)
                  }
                >
                  {repo.excluded ? "Include" : "Exclude"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRefresh(repo.path)}
                  title="Refresh metadata"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemove(repo.path, repo.name)}
                  title="Remove from Git Wrapped"
                  className="hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <OnlineImportModal open={onlineOpen} onClose={() => setOnlineOpen(false)} />
    </div>
  );
}
