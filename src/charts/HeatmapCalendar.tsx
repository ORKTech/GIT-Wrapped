import { useMemo, useState } from "react";
import type { DailyActivity } from "../types/models";

interface HeatmapCalendarProps {
  daily: DailyActivity[];
  darkOverlay?: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function HeatmapCalendar({
  daily,
  darkOverlay = false,
}: HeatmapCalendarProps) {
  const [hovered, setHovered] = useState<DailyActivity | null>(null);

  const weeks = useMemo(() => {
    if (daily.length === 0) return [];
    const firstDate = new Date(`${daily[0].date}T00:00:00`);
    const padStart = firstDate.getDay(); // 0=Sun
    const cells: (DailyActivity | null)[] = Array(padStart).fill(null);
    for (const d of daily) cells.push(d);
    const cols: (DailyActivity | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      cols.push(cells.slice(i, i + 7));
    }
    return cols;
  }, [daily]);

  const levelColor = (level: number) => {
    if (darkOverlay) {
      return [
        "bg-white/10",
        "bg-violet-400/35",
        "bg-violet-400/60",
        "bg-fuchsia-400/80",
        "bg-orange-400",
      ][level] ?? "bg-white/10";
    }
    return [
      "bg-surface-subtle",
      "bg-violet-500/25",
      "bg-violet-500/50",
      "bg-fuchsia-500/75",
      "bg-orange-400",
    ][level] ?? "bg-surface-subtle";
  };

  if (daily.length === 0) return null;

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[680px]">
        <div className="flex justify-between text-[10px] font-medium opacity-60 mb-1.5 px-1">
          {MONTHS.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
        <div className="flex gap-[3px]">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {Array.from({ length: 7 }).map((_, di) => {
                const cell = week[di] ?? null;
                if (!cell) {
                  return <div key={di} className="w-[10px] h-[10px]" />;
                }
                return (
                  <button
                    key={cell.date}
                    type="button"
                    aria-label={`${cell.date}: ${cell.commits} commits`}
                    onMouseEnter={() => setHovered(cell)}
                    onMouseLeave={() => setHovered(null)}
                    className={`w-[10px] h-[10px] rounded-[2px] transition-transform hover:scale-125 ${levelColor(
                      cell.level
                    )}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mt-3 text-xs opacity-75">
          <span>
            {hovered
              ? `${hovered.date} — ${hovered.commits} commit${
                  hovered.commits === 1 ? "" : "s"
                } (+${hovered.additions} / -${hovered.deletions})`
              : "Hover over a day to inspect activity"}
          </span>
          <div className="flex items-center gap-1.5">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lv) => (
              <span
                key={lv}
                className={`w-[10px] h-[10px] rounded-[2px] ${levelColor(lv)}`}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>
    </div>
  );
}
