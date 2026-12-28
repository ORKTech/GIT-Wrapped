import { History, Sparkles, Trash2 } from "lucide-react";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import { formatNumber, formatRelativeDate } from "../utils/format";
import { Button, Card, EmptyState } from "../components/UI";

export function HistoryPage() {
  const { history, refreshHistory, setActiveReport, setPage, showNotice } =
    useApp();

  const openReport = async (id: string) => {
    const report = await api.getReport(id);
    if (report) {
      setActiveReport(report);
      setPage("wrapped");
    }
  };

  const deleteReport = async (id: string) => {
    await api.deleteReport(id);
    await refreshHistory();
    showNotice("Saved report deleted from local history.");
  };

  return (
    <div className="space-y-6">
      <header>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400 mb-1">
          History
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">
          Saved Reports
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          All generated reports are stored locally in SQLite on your machine.
        </p>
      </header>

      {history.length === 0 ? (
        <EmptyState
          icon={<History className="w-7 h-7" />}
          title="No saved reports yet"
          description="Whenever you run an analysis, your generated Wrapped report is saved here so you can reopen or export it anytime."
          action={
            <Button variant="primary" onClick={() => setPage("repositories")}>
              Run Your First Analysis
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <Card
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-lg font-bold text-ink">
                    {item.year} Wrapped
                  </span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400 border border-violet-500/25">
                    {item.developerPersona}
                  </span>
                </div>
                <div className="text-xs text-ink-muted mt-1">
                  {formatNumber(item.totalCommits)} commits •{" "}
                  {item.activeDays} active days • {item.longestStreak}-day
                  streak • {item.unlockedAchievements} achievements
                </div>
                <div className="text-[11px] text-ink-faint mt-1">
                  Generated {formatRelativeDate(item.createdAt)} • Repos:{" "}
                  {item.repoNames.slice(0, 4).join(", ")}
                  {item.repoNames.length > 4
                    ? ` +${item.repoNames.length - 4} more`
                    : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openReport(item.id)}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Open Story
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteReport(item.id)}
                  className="hover:text-rose-400"
                  title="Delete report"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
