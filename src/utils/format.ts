import type { AchievementRarity } from "../types/models";

export function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(Math.round(value));
}

export function formatSigned(value: number): string {
  const formatted = formatNumber(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return "0";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatRelativeDate(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatHourLabel(hourLabel: string): string {
  const hour = parseInt(hourLabel.split(":")[0] ?? "0", 10);
  if (Number.isNaN(hour)) return hourLabel;
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${suffix}`;
}

export function rarityMeta(rarity: AchievementRarity): {
  label: string;
  classes: string;
} {
  switch (rarity) {
    case "legendary":
      return {
        label: "Legendary",
        classes:
          "bg-amber-500/15 text-amber-400 border border-amber-500/30",
      };
    case "epic":
      return {
        label: "Epic",
        classes:
          "bg-purple-500/15 text-purple-300 border border-purple-500/30",
      };
    case "rare":
      return {
        label: "Rare",
        classes: "bg-sky-500/15 text-sky-300 border border-sky-500/30",
      };
    case "uncommon":
      return {
        label: "Uncommon",
        classes:
          "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
      };
    default:
      return {
        label: "Common",
        classes: "bg-slate-500/15 text-slate-300 border border-slate-500/30",
      };
  }
}

export const AVAILABLE_TIMEZONES: { label: string; offsetMinutes: number }[] = [
  { label: "UTC-08:00 (PST)", offsetMinutes: -480 },
  { label: "UTC-05:00 (EST)", offsetMinutes: -300 },
  { label: "UTC+00:00 (UTC)", offsetMinutes: 0 },
  { label: "UTC+01:00 (CET)", offsetMinutes: 60 },
  { label: "UTC+05:30 (IST)", offsetMinutes: 330 },
  { label: "UTC+08:00 (SGT/CST)", offsetMinutes: 480 },
  { label: "UTC+09:00 (JST)", offsetMinutes: 540 },
  { label: "UTC+10:00 (AEST)", offsetMinutes: 600 },
];
