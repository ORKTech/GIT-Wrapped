import { api } from "../services/api";
import type { WrappedReport } from "../types/models";
import { renderShareCardToCanvas } from "./renderCard";
import { renderSummaryPoster } from "./summaryPoster";
import type { ShareCardId, StudioThemeId } from "./themes";
import { renderWallpaperV2 } from "./wallpaperEngine";

const STORY_SLIDES: ShareCardId[] = [
  "year-in-code",
  "total-commits",
  "heatmap",
  "consistency",
  "peak-month",
  "active-weekday",
  "peak-hour",
  "longest-streak",
  "biggest-project",
  "languages",
  "repositories",
  "achievements",
];

/**
 * Generates and saves a complete standalone downloadable Git Wrapped ZIP bundle:
 * - Master Summary Poster (2x high-res PNG)
 * - Full 12-slide Social Story sequence (PNG)
 * - Matching 1920×1080 Contribution Atlas Desktop Wallpaper (PNG)
 * - Redacted report summary JSON
 */
export async function downloadCompleteWrappedBundle(
  report: WrappedReport,
  options?: {
    themeId?: StudioThemeId;
    hideRepoNames?: boolean;
    hideAuthors?: boolean;
    showBranding?: boolean;
  }
): Promise<{ outputPath: string; bytesWritten: number; fileCount: number } | null> {
  const savePath = await api.pickSavePath(
    `git-wrapped-${report.year}-complete.zip`,
    "zip"
  );
  if (!savePath) return null;

  const themeId: StudioThemeId = options?.themeId ?? "github-dark";
  const hideRepoNames = options?.hideRepoNames ?? false;
  const hideAuthors = options?.hideAuthors ?? false;
  const showBranding = options?.showBranding ?? true;

  const files: { filename: string; dataBase64: string }[] = [];

  // 1. Master Summary Poster (2x crisp)
  const poster = renderSummaryPoster({
    report,
    composition: "comprehensive-poster",
    mode: "dark",
    accent: "#3fb950",
    hideRepoNames,
    showBranding,
    scale: 2,
  });
  files.push({
    filename: `00-master-summary-${report.year}.png`,
    dataBase64: poster.toDataURL("image/png"),
  });

  // 2. Social Story Sequence (1080×1350 crisp portrait cards)
  STORY_SLIDES.forEach((cardId, i) => {
    const canvas = renderShareCardToCanvas({
      report,
      cardId,
      themeId,
      width: 1080,
      height: 1350,
      scale: 1,
      hideRepoNames,
      hideAuthors,
      hideBranding: !showBranding,
      showWatermark: false,
    });
    files.push({
      filename: `story/${String(i + 1).padStart(2, "0")}-${cardId}.png`,
      dataBase64: canvas.toDataURL("image/png"),
    });
  });

  // 3. Matching 1920×1080 Desktop Wallpaper
  const wp = renderWallpaperV2({
    report,
    designId: "cu-atlas",
    width: 1920,
    height: 1080,
    mode: "dark",
    density: "balanced",
    accent: "#3fb950",
    bgIntensity: 0.9,
    dataVisibility: 0.95,
    align: "center",
    safeArea: true,
    showName: false,
    displayName: "",
    showYear: true,
    showHeatmap: true,
    showStats: true,
    showBranding,
  });
  files.push({
    filename: `wallpaper-${report.year}-1920x1080.png`,
    dataBase64: wp.toDataURL("image/png"),
  });

  // 4. Clean JSON data snapshot (emails stripped)
  const cleanJson = JSON.stringify(
    {
      year: report.year,
      timezone: report.timezoneLabel,
      persona: report.developerPersona,
      personaReasons: report.personaReasons ?? [],
      headline: report.narrativeHeadline ?? "",
      general: report.analytics.general,
      mostActiveMonth: report.analytics.activity.mostActiveMonth,
      mostActiveWeekday: report.analytics.activity.mostActiveWeekday,
      longestStreak: report.analytics.activity.longestStreak,
      topLanguages: report.analytics.languages.slice(0, 8),
      topRepositories: report.analytics.repositories.slice(0, 10).map((r, i) => ({
        name: hideRepoNames ? `Repository ${i + 1}` : r.name,
        commits: r.commits,
        activeDays: r.activeDays,
        percentage: r.percentage,
        topLanguage: r.topLanguage,
      })),
    },
    null,
    2
  );
  files.push({
    filename: `git-wrapped-${report.year}.json`,
    dataBase64: btoa(unescape(encodeURIComponent(cleanJson))),
  });

  const res = await api.exportBatchZip({ outputPath: savePath, files });
  return {
    outputPath: res.outputPath,
    bytesWritten: res.bytesWritten,
    fileCount: files.length,
  };
}

/**
 * Exports all Wrapped slides + Master Summary Poster + 1080p Wallpaper strictly as PNG images in a ZIP.
 */
export async function downloadAllWrappedAsImages(
  report: WrappedReport,
  options?: {
    themeId?: StudioThemeId;
    hideRepoNames?: boolean;
    hideAuthors?: boolean;
    showBranding?: boolean;
  }
): Promise<{ outputPath: string; bytesWritten: number; fileCount: number } | null> {
  const savePath = await api.pickSavePath(
    `git-wrapped-${report.year}-all-images.zip`,
    "zip"
  );
  if (!savePath) return null;

  const themeId: StudioThemeId = options?.themeId ?? "github-dark";
  const hideRepoNames = options?.hideRepoNames ?? false;
  const hideAuthors = options?.hideAuthors ?? false;
  const showBranding = options?.showBranding ?? true;

  const files: { filename: string; dataBase64: string }[] = [];

  const poster = renderSummaryPoster({
    report,
    composition: "comprehensive-poster",
    mode: "dark",
    accent: "#3fb950",
    hideRepoNames,
    showBranding,
    scale: 2,
  });
  files.push({
    filename: `00-master-summary-${report.year}.png`,
    dataBase64: poster.toDataURL("image/png"),
  });

  STORY_SLIDES.forEach((cardId, i) => {
    const canvas = renderShareCardToCanvas({
      report,
      cardId,
      themeId,
      width: 1080,
      height: 1350,
      scale: 1,
      hideRepoNames,
      hideAuthors,
      hideBranding: !showBranding,
      showWatermark: false,
    });
    files.push({
      filename: `${String(i + 1).padStart(2, "0")}-${cardId}.png`,
      dataBase64: canvas.toDataURL("image/png"),
    });
  });

  const wp = renderWallpaperV2({
    report,
    designId: "dd-plate",
    width: 1920,
    height: 1080,
    mode: "dark",
    density: "data-first",
    accent: "#3fb950",
    bgIntensity: 0.9,
    dataVisibility: 0.95,
    align: "left",
    safeArea: true,
    showName: false,
    displayName: "",
    showYear: true,
    showHeatmap: true,
    showStats: true,
    showBranding,
  });
  files.push({
    filename: `13-wallpaper-master-${report.year}-1920x1080.png`,
    dataBase64: wp.toDataURL("image/png"),
  });

  const res = await api.exportBatchZip({ outputPath: savePath, files });
  return {
    outputPath: res.outputPath,
    bytesWritten: res.bytesWritten,
    fileCount: files.length,
  };
}
