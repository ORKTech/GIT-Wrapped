import { useState } from "react";
import { BarChart3, Download, Info } from "lucide-react";
import {
  HourDistributionChart,
  LanguageDonutChart,
  MonthlyTrendChart,
  RepoComparisonChart,
  WeekdayBarChart,
} from "../charts/AnalyticsCharts";
import { HeatmapCalendar } from "../charts/HeatmapCalendar";
import { Button, Card, EmptyState } from "../components/UI";
import { useApp } from "../stores/AppContext";
import { formatHourLabel, formatNumber, formatSigned } from "../utils/format";

type TabId = "overview" | "activity" | "repositories" | "languages" | "files";

export function AnalyticsPage() {
  const { activeReport, setPage, setExportOpen } = useApp();
  const [tab, setTab] = useState<TabId>("overview");

  if (!activeReport) {
    return (
      <EmptyState
        icon={<BarChart3 className="w-7 h-7" />}
        title="No analytics available yet"
        description="Analyze at least one local Git repository to explore detailed commit, activity, repository, and language metrics."
        action={
          <Button variant="primary" onClick={() => setPage("repositories")}>
            Go to Repositories
          </Button>
        }
      />
    );
  }

  const { analytics } = activeReport;
  const g = analytics.general;
  const a = analytics.activity;

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "activity", label: "Activity" },
    { id: "repositories", label: "Repositories" },
    { id: "languages", label: "Languages" },
    { id: "files", label: "Files & Directories" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400 mb-1">
            Analytics • {activeReport.year}
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Deep Insights
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Timezone: {analytics.timezoneLabel} • Merge commits:{" "}
            {analytics.includeMerges ? "Included" : "Excluded"}
          </p>
        </div>

        <Button variant="secondary" onClick={() => setExportOpen(true)}>
          <Download className="w-4 h-4" />
          Export Report
        </Button>
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-surface-elevated border border-line w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              tab === t.id
                ? "bg-violet-500 text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <div className="text-xs text-ink-muted">Unique Commits</div>
              <div className="text-2xl font-bold text-ink mt-1">
                {formatNumber(g.uniqueCommits)}
              </div>
              <div className="text-[11px] text-ink-faint mt-1">
                {g.duplicateCommitsSkipped} duplicates skipped
              </div>
            </Card>
            <Card>
              <div className="text-xs text-ink-muted">Lines Added</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                +{formatNumber(g.totalAdditions)}
              </div>
              <div className="text-[11px] text-ink-faint mt-1">
                {g.averageLinesPerCommit.toFixed(1)} avg lines/commit
              </div>
            </Card>
            <Card>
              <div className="text-xs text-ink-muted">Lines Deleted</div>
              <div className="text-2xl font-bold text-rose-400 mt-1">
                -{formatNumber(g.totalDeletions)}
              </div>
              <div className="text-[11px] text-ink-faint mt-1">
                Net: {formatSigned(g.netLineChanges)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-ink-muted">Files Modified</div>
              <div className="text-2xl font-bold text-ink mt-1">
                {formatNumber(g.totalFilesModified)}
              </div>
              <div className="text-[11px] text-ink-faint mt-1">
                {g.activeWeeks} active weeks • {g.activeMonths} months
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="text-sm font-semibold text-ink mb-3">
              Monthly Commit Trend
            </h2>
            <MonthlyTrendChart data={a.monthly} />
          </Card>

          {analytics.notes.length > 0 && (
            <div className="rounded-2xl border border-line bg-surface-subtle/40 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Info className="w-3.5 h-3.5 text-violet-400" />
                Methodology &amp; Notes
              </div>
              {analytics.notes.map((n, i) => (
                <p key={i} className="text-xs text-ink-muted">
                  • {n}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Activity */}
      {tab === "activity" && (
        <div className="space-y-4">
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-4">
              Daily Activity Calendar
            </h2>
            <HeatmapCalendar daily={a.daily} />
          </Card>
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <h2 className="text-sm font-semibold text-ink mb-1">
                Weekday Distribution
              </h2>
              <p className="text-xs text-ink-faint mb-3">
                Peak: {a.mostActiveWeekday?.label ?? "—"} • Weekend share:{" "}
                {a.weekendPercentage.toFixed(1)}%
              </p>
              <WeekdayBarChart data={a.weekdayDistribution} />
            </Card>
            <Card>
              <h2 className="text-sm font-semibold text-ink mb-1">
                Hour of Day Distribution
              </h2>
              <p className="text-xs text-ink-faint mb-3">
                Peak:{" "}
                {a.mostActiveHour
                  ? formatHourLabel(a.mostActiveHour.label)
                  : "—"}{" "}
                (commit timestamps only)
              </p>
              <HourDistributionChart data={a.hourDistribution} />
            </Card>
          </div>
        </div>
      )}

      {/* Repositories */}
      {tab === "repositories" && (
        <div className="space-y-4">
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-3">
              Repository Comparison
            </h2>
            <RepoComparisonChart repos={analytics.repositories} height={280} />
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="py-2 pr-4">Repository</th>
                  <th className="py-2 pr-4">Commits</th>
                  <th className="py-2 pr-4">Share</th>
                  <th className="py-2 pr-4">Lines +/-</th>
                  <th className="py-2 pr-4">Active Days</th>
                  <th className="py-2">Top Language</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {analytics.repositories.map((r) => (
                  <tr key={r.path}>
                    <td className="py-2.5 pr-4 font-medium text-ink">
                      {r.name}
                    </td>
                    <td className="py-2.5 pr-4">{formatNumber(r.commits)}</td>
                    <td className="py-2.5 pr-4">{r.percentage.toFixed(1)}%</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">
                      <span className="text-emerald-400">
                        +{formatNumber(r.additions)}
                      </span>{" "}
                      /{" "}
                      <span className="text-rose-400">
                        -{formatNumber(r.deletions)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">{r.activeDays}</td>
                    <td className="py-2.5 text-ink-muted">
                      {r.topLanguage ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Languages */}
      {tab === "languages" && (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-1">
              Language Distribution
            </h2>
            <p className="text-xs text-ink-faint mb-4">
              Estimated from file extensions; vendored &amp; lockfiles excluded.
            </p>
            <LanguageDonutChart languages={analytics.languages} height={280} />
          </Card>
          <Card className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">Breakdown</h2>
            {analytics.languages.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No recognized source files were modified in this window.
              </p>
            ) : (
              analytics.languages.map((l) => (
                <div key={l.language} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-ink">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: l.color }}
                      />
                      {l.language}
                      {l.isEstimate && (
                        <span className="text-[10px] text-ink-faint">(est.)</span>
                      )}
                    </span>
                    <span className="text-ink-muted">
                      {l.percentage.toFixed(1)}% • {l.commits} commits
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, l.percentage)}%`,
                        backgroundColor: l.color,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {/* Files & Directories */}
      {tab === "files" && (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-3">
              Most Modified Files
            </h2>
            <div className="space-y-2.5">
              {analytics.topFiles.slice(0, 12).map((f) => (
                <div
                  key={`${f.repoName}:${f.path}`}
                  className="flex items-center justify-between gap-3 text-xs border-b border-line pb-2 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-ink truncate">{f.path}</div>
                    <div className="text-[11px] text-ink-faint">{f.repoName}</div>
                  </div>
                  <span className="shrink-0 font-semibold text-violet-400">
                    {f.commits}x
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-3">
              Most Active Directories
            </h2>
            <div className="space-y-3">
              {analytics.topDirectories.map((d) => (
                <div key={d.directory} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono text-ink">{d.directory}</span>
                    <span className="text-ink-muted">
                      {d.commits} commits ({d.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                      style={{ width: `${Math.max(2, d.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
