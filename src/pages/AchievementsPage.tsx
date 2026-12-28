import { useState } from "react";
import {
  Calendar,
  Crown,
  Flag,
  Flame,
  FolderGit2,
  Languages,
  Lock,
  Moon,
  RefreshCw,
  Scissors,
  Sparkles,
  Sunrise,
  Trophy,
  Zap,
} from "lucide-react";
import { Button, Card, EmptyState } from "../components/UI";
import { useApp } from "../stores/AppContext";
import { rarityMeta } from "../utils/format";

function AchievementIcon({ name }: { name: string }) {
  const cls = "w-5 h-5";
  switch (name) {
    case "moon":
      return <Moon className={cls} />;
    case "sunrise":
      return <Sunrise className={cls} />;
    case "calendar":
      return <Calendar className={cls} />;
    case "crown":
      return <Crown className={cls} />;
    case "refresh-cw":
      return <RefreshCw className={cls} />;
    case "languages":
      return <Languages className={cls} />;
    case "scissors":
      return <Scissors className={cls} />;
    case "flame":
      return <Flame className={cls} />;
    case "flag":
      return <Flag className={cls} />;
    case "folder-git-2":
      return <FolderGit2 className={cls} />;
    case "zap":
      return <Zap className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

export function AchievementsPage() {
  const { activeReport, setPage } = useApp();
  const [filter, setFilter] = useState<"all" | "unlocked" | "locked">("all");

  if (!activeReport) {
    return (
      <EmptyState
        icon={<Trophy className="w-7 h-7" />}
        title="No achievements calculated yet"
        description="Analyze your local Git repositories to unlock reproducible developer achievements based strictly on your history."
        action={
          <Button variant="primary" onClick={() => setPage("repositories")}>
            Add Repositories
          </Button>
        }
      />
    );
  }

  const all = activeReport.achievements;
  const unlockedCount = all.filter((a) => a.unlocked).length;
  const visible = all.filter((a) => {
    if (filter === "unlocked") return a.unlocked;
    if (filter === "locked") return !a.unlocked;
    return true;
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400 mb-1">
            Achievements • {activeReport.year}
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            {unlockedCount} of {all.length} Unlocked
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Every achievement is deterministic and reproducible directly from your
            Git data.
          </p>
        </div>

        <div className="flex gap-1.5 p-1 rounded-2xl bg-surface-elevated border border-line">
          {(["all", "unlocked", "locked"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                filter === f
                  ? "bg-violet-500 text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </header>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((ach) => {
          const rm = rarityMeta(ach.rarity);
          return (
            <Card
              key={ach.id}
              className={`flex flex-col justify-between transition ${
                ach.unlocked
                  ? "border-violet-500/30 bg-surface-elevated"
                  : "opacity-65 bg-surface-elevated/50"
              }`}
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      ach.unlocked
                        ? "bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30 text-violet-300"
                        : "bg-surface-subtle text-ink-faint"
                    }`}
                  >
                    {ach.unlocked ? (
                      <AchievementIcon name={ach.icon} />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${rm.classes}`}
                  >
                    {rm.label}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-ink mb-1">
                  {ach.name}
                </h3>
                <p className="text-xs text-ink-muted mb-3">{ach.description}</p>
              </div>

              <div className="space-y-2 pt-3 border-t border-line">
                <div className="flex justify-between text-[11px] text-ink-faint">
                  <span>Progress</span>
                  <span>{ach.progressPercent.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      ach.unlocked
                        ? "bg-gradient-to-r from-violet-500 to-orange-400"
                        : "bg-ink-faint/40"
                    }`}
                    style={{ width: `${ach.progressPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-ink-faint">
                  {ach.unlockCondition}
                </p>
                {ach.supportingStats.length > 0 && (
                  <div className="text-[11px] text-violet-400 font-medium">
                    {ach.supportingStats.join(" • ")}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
