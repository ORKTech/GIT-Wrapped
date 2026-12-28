import { useState } from "react";
import { ChevronDown, ChevronUp, Globe, Loader2, Lock, Search, ShieldCheck, Sparkles, User, X } from "lucide-react";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import { Button } from "./UI";

interface DiscoveredRepo {
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  stargazersCount: number;
  fork: boolean;
  isPrivate: boolean;
  pushedAt: string | null;
}

export function OnlineImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { setActiveReport, refreshRepositories, refreshHistory, setPage, preferences, showNotice } = useApp();
  const [mode, setMode] = useState<"repo" | "profile">("repo");
  const [urlInput, setUrlInput] = useState("");
  const [profileInput, setProfileInput] = useState("");
  const [discovered, setDiscovered] = useState<DiscoveredRepo[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [tokenInput, setTokenInput] = useState("");
  const [showAuth, setShowAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleAnalyzeSingle = async () => {
    setErr(null);
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErr("Enter a GitHub repository URL (e.g. https://github.com/owner/repo).");
      return;
    }

    setBusy(true);
    try {
      const res = await api.analyzeRemoteGitHub({
        url: trimmed,
        year: preferences.defaultYear,
        token: tokenInput.trim() ? tokenInput.trim() : null,
        timezoneOffsetMinutes: preferences.timezoneOffsetMinutes,
        timezoneLabel: preferences.timezoneLabel,
        includeMerges: preferences.includeMerges,
      });
      setActiveReport(res.report);
      await Promise.all([refreshRepositories(), refreshHistory()]);
      setTokenInput("");
      setUrlInput("");
      showNotice(
        `Added ${res.diagnostics.owner}/${res.diagnostics.repo} (${res.diagnostics.uniqueCommits} commits) & updated unified Wrapped.`
      );
      setPage("wrapped");
      onClose();
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleDiscoverProfile = async () => {
    setErr(null);
    const trimmed = profileInput.trim();
    if (!trimmed) {
      setErr("Enter a GitHub username or profile URL (e.g. https://github.com/username).");
      return;
    }
    setBusy(true);
    try {
      const list = await api.discoverGitHubProfile(
        trimmed,
        tokenInput.trim() ? tokenInput.trim() : null
      );
      setDiscovered(list);
      const init: Record<string, boolean> = {};
      list.filter((r) => !r.fork).slice(0, 8).forEach((r) => {
        init[r.htmlUrl] = true;
      });
      setSelected(init);
      if (list.length === 0) {
        setErr("No accessible repositories found for that GitHub profile.");
      }
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeBatch = async () => {
    const urls = Object.entries(selected)
      .filter(([, checked]) => checked)
      .map(([u]) => u);
    if (urls.length === 0) {
      setErr("Select at least one repository to add.");
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const res = await api.analyzeRemoteGitHubBatch({
        urls,
        year: preferences.defaultYear,
        token: tokenInput.trim() ? tokenInput.trim() : null,
        timezoneOffsetMinutes: preferences.timezoneOffsetMinutes,
        timezoneLabel: preferences.timezoneLabel,
        includeMerges: preferences.includeMerges,
      });
      setActiveReport(res.report);
      await Promise.all([refreshRepositories(), refreshHistory()]);
      setTokenInput("");
      setDiscovered([]);
      setSelected({});
      showNotice(
        `Added ${urls.length} repository(ies) (${res.diagnostics.uniqueCommits} commits) into your unified Wrapped.`
      );
      setPage("wrapped");
      onClose();
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const selectedCount = Object.values(selected).filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-surface-elevated border border-line p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Add Online GitHub Repos
              </h2>
              <p className="text-xs text-ink-muted">
                Saved alongside your existing local &amp; online repositories — zero cloning.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode toggle: Single Repo vs Direct Profile */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-subtle border border-line mb-4">
          <button
            onClick={() => { setMode("repo"); setErr(null); }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition ${
              mode === "repo" ? "bg-violet-500 text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Single Repository
          </button>
          <button
            onClick={() => { setMode("profile"); setErr(null); }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition ${
              mode === "profile" ? "bg-violet-500 text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            GitHub Profile
          </button>
        </div>

        {mode === "repo" ? (
          <div className="space-y-3">
            <label className="text-xs font-medium text-ink-muted block">
              GitHub Repository URL
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://github.com/owner/repository"
              className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2.5 text-sm text-ink"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAnalyzeSingle();
              }}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <label className="text-xs font-medium text-ink-muted block">
              GitHub Username or Profile URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={profileInput}
                onChange={(e) => setProfileInput(e.target.value)}
                placeholder="username or https://github.com/username"
                className="flex-1 rounded-xl bg-surface-subtle border border-line px-3 py-2 text-sm text-ink"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleDiscoverProfile();
                }}
              />
              <Button variant="secondary" onClick={handleDiscoverProfile} disabled={busy}>
                <Search className="w-4 h-4" />
                Load
              </Button>
            </div>

            {discovered.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-ink-muted">
                  <span>{discovered.length} repos found ({selectedCount} selected)</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const all: Record<string, boolean> = {};
                        discovered.forEach((r) => { all[r.htmlUrl] = true; });
                        setSelected(all);
                      }}
                      className="text-violet-400 hover:underline"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected({})}
                      className="hover:text-ink"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                  {discovered.map((r) => (
                    <label
                      key={r.fullName}
                      className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-subtle/40 px-3 py-2 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selected[r.htmlUrl])}
                        onChange={() =>
                          setSelected((prev) => ({ ...prev, [r.htmlUrl]: !prev[r.htmlUrl] }))
                        }
                        className="mt-1 accent-violet-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-ink truncate">
                          {r.name}
                          {r.language && (
                            <span className="ml-2 text-[10px] text-violet-400">{r.language}</span>
                          )}
                          {r.fork && (
                            <span className="ml-2 text-[10px] text-ink-faint">(fork)</span>
                          )}
                        </div>
                        {r.description && (
                          <div className="text-[11px] text-ink-faint truncate">{r.description}</div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowAuth((s) => !s)}
          className="flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink mt-3"
        >
          <Lock className="w-3.5 h-3.5" />
          GitHub token (optional — 5,000 req/hr &amp; private repos)
          {showAuth ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showAuth && (
          <div className="rounded-xl border border-line bg-surface-subtle/40 p-3 space-y-1.5 mt-2">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="GitHub token (in-memory only, never saved or logged)"
              autoComplete="off"
              className="w-full rounded-lg bg-surface-elevated border border-line px-3 py-1.5 text-xs text-ink"
            />
          </div>
        )}

        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-2.5 flex items-start gap-2 text-[11px] text-emerald-300 mt-3">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Online repos are cached in local SQLite and automatically unified with all your existing local &amp; online repositories whenever you add new ones.
          </span>
        </div>

        {err && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 mt-3">
            {err}
          </div>
        )}

        <div className="flex justify-end gap-2 mt-5">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {mode === "repo" ? (
            <Button variant="primary" onClick={handleAnalyzeSingle} disabled={busy}>
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Fetching...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Add &amp; Update Wrapped
                </>
              )}
            </Button>
          ) : (
            <Button variant="primary" onClick={handleAnalyzeBatch} disabled={busy || selectedCount === 0}>
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Add Selected ({selectedCount})
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
