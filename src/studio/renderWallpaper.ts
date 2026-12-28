import type { WrappedReport } from "../types/models";
import { drawThemeBackground } from "./renderCard";
import { getStudioTheme, type StudioThemeId, type WallpaperLayoutId } from "./themes";

export interface WallpaperRenderOptions {
  report: WrappedReport;
  layout: WallpaperLayoutId;
  themeId: StudioThemeId;
  width: number;
  height: number;
  align: "left" | "center" | "right";
  safeArea: boolean;
  displayName: string;
  quote: string;
  accentOverride?: string;
  hideRepoNames: boolean;
  showBranding: boolean;
  // Granular element toggles
  showCommits?: boolean;
  showActiveDays?: boolean;
  showStreak?: boolean;
  showLanguage?: boolean;
  showRepo?: boolean;
  showHeatmap?: boolean;
  showQuote?: boolean;
}

export function renderWallpaperToCanvas(opts: WallpaperRenderOptions): HTMLCanvasElement {
  const w = Math.max(400, opts.width);
  const h = Math.max(400, opts.height);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const theme = getStudioTheme(opts.themeId);
  const accent = opts.accentOverride?.trim() || theme.accent;
  drawThemeBackground(ctx, theme, w, h, accent);

  const u = Math.min(w, h) / 100;
  const padX = opts.safeArea ? Math.round(w * 0.12) : Math.round(w * 0.06);
  const padTop = opts.safeArea ? Math.round(h * 0.12) : Math.round(h * 0.07);
  const padBottom = opts.safeArea ? Math.round(h * 0.14) : Math.round(h * 0.07);
  const innerW = w - padX * 2;
  const centerY = padTop + (h - padTop - padBottom) / 2;

  const anchorX =
    opts.align === "left" ? padX : opts.align === "right" ? w - padX : w / 2;
  ctx.textAlign = opts.align;

  const g = opts.report.analytics.general;
  const a = opts.report.analytics.activity;
  const topLang = opts.report.analytics.languages[0]?.language ?? "—";
  const topRepo = opts.hideRepoNames
    ? "Private Project"
    : opts.report.analytics.mostActiveRepository?.name ?? "—";
  const peakMonth = a.mostActiveMonth?.label ?? "—";
  const name = opts.displayName.trim() || `${opts.report.year} Developer`;
  const quote =
    opts.quote.trim() ||
    opts.report.narrativeHeadline ||
    `${g.totalCommits.toLocaleString()} commits. One year of building.`;

  const showCommits = opts.showCommits !== false;
  const showActiveDays = opts.showActiveDays !== false;
  const showStreak = opts.showStreak !== false;
  const showLanguage = opts.showLanguage !== false;
  const showRepo = opts.showRepo !== false;
  const showHeatmap = opts.showHeatmap !== false;
  const showQuote = opts.showQuote !== false;

  const statTokens = [
    showCommits ? `${g.totalCommits.toLocaleString()} commits` : null,
    showActiveDays ? `${g.activeDays} active days` : null,
    showStreak ? `${a.longestStreak.length}-day streak` : null,
    showLanguage ? topLang : null,
    showRepo ? topRepo : null,
  ].filter(Boolean) as string[];

  const drawMatrix = (sx: number, sy: number, mw: number, mh: number) => {
    if (!showHeatmap || a.daily.length === 0) return;
    const cols = 53;
    const rows = 7;
    const gap = Math.max(3, u * 0.36);
    const cell = Math.min((mw - gap * (cols - 1)) / cols, (mh - gap * (rows - 1)) / rows);
    const gridW = cols * cell + (cols - 1) * gap;
    const ox = sx + (mw - gridW) / 2;
    const ghPalette = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];
    a.daily.forEach((d, idx) => {
      const col = Math.floor(idx / 7);
      const row = idx % 7;
      ctx.fillStyle =
        theme.layoutStyle === "github"
          ? ghPalette[d.level]
          : d.level === 0
            ? theme.cardStroke
            : accent;
      ctx.globalAlpha =
        theme.layoutStyle === "github"
          ? 0.92
          : d.level === 0
            ? 0.32
            : [0.22, 0.42, 0.65, 0.85, 1.0][d.level] ?? 0.5;
      ctx.beginPath();
      ctx.roundRect(ox + col * (cell + gap), sy + row * (cell + gap), cell, cell, Math.max(2, cell * 0.22));
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  switch (opts.layout) {
    case "heatmap": {
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(u * 2.0)}px ${theme.fontBody}`;
      ctx.fillText(name.toUpperCase(), anchorX, padTop + u * 6);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 7.2)}px ${theme.fontDisplay}`;
      ctx.fillText(`${opts.report.year} in Code`, anchorX, padTop + u * 14);
      if (statTokens.length > 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(u * 2.2)}px ${theme.fontBody}`;
        ctx.fillText(statTokens.join("   •   "), anchorX, padTop + u * 19.5);
      }
      drawMatrix(padX, centerY - u * 8, innerW, h * 0.36);
      if (showQuote) {
        ctx.fillStyle = theme.faint;
        ctx.font = `500 ${Math.round(u * 2.0)}px ${theme.fontBody}`;
        ctx.fillText(quote, anchorX, h - padBottom - u * 2);
      }
      break;
    }

    case "minimal-typography": {
      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(u * 2.1)}px ${theme.fontBody}`;
      ctx.fillText(name.toUpperCase(), anchorX, centerY - u * 16);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 26)}px ${theme.fontDisplay}`;
      ctx.fillText(`${opts.report.year}`, anchorX, centerY + u * 6);
      if (statTokens.length > 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = `600 ${Math.round(u * 2.3)}px ${theme.fontBody}`;
        ctx.fillText(statTokens.slice(0, 4).join("   ·   "), anchorX, centerY + u * 14);
      }
      if (showQuote) {
        ctx.fillStyle = theme.faint;
        ctx.font = `500 ${Math.round(u * 1.9)}px ${theme.fontBody}`;
        ctx.fillText(quote, anchorX, centerY + u * 19.5);
      }
      break;
    }

    case "data-art": {
      const bars = a.daily;
      const maxC = Math.max(1, ...bars.map((d) => d.commits));
      const bw = w / Math.max(1, bars.length);
      bars.forEach((d, i) => {
        const bh = (d.commits / maxC) * (h * 0.44);
        ctx.fillStyle = d.commits > maxC * 0.65 ? theme.accent2 : accent;
        ctx.globalAlpha = 0.22 + (d.commits / maxC) * 0.56;
        ctx.fillRect(i * bw, centerY - bh / 2, Math.max(1.5, bw - 1), Math.max(2, bh));
      });
      ctx.globalAlpha = 1;
      if (showCommits) {
        ctx.fillStyle = theme.ink;
        ctx.font = `900 ${Math.round(u * 13)}px ${theme.fontDisplay}`;
        ctx.fillText(g.totalCommits.toLocaleString(), anchorX, centerY - u * 1);
      }
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(u * 2.6)}px ${theme.fontBody}`;
      ctx.fillText(`${opts.report.year} • ${opts.report.developerPersona}`, anchorX, centerY + u * 6);
      break;
    }

    case "terminal": {
      ctx.textAlign = "left";
      const boxW = Math.min(innerW, w * 0.64);
      const lines = [
        `$ git-wrapped --wallpaper ${opts.report.year}`,
        `> developer       : ${name}`,
        showCommits ? `> commits         : ${g.totalCommits.toLocaleString()}` : null,
        showActiveDays ? `> active_days     : ${g.activeDays}` : null,
        showStreak ? `> longest_streak  : ${a.longestStreak.length} days` : null,
        showLanguage ? `> top_language    : ${topLang}` : null,
        showRepo ? `> top_repository  : ${topRepo}` : null,
        `> peak_month      : ${peakMonth}`,
        `> persona         : ${opts.report.developerPersona}`,
      ].filter(Boolean) as string[];
      const boxH = u * (11 + lines.length * 4.2);
      const bx = opts.align === "left" ? padX : opts.align === "right" ? w - padX - boxW : (w - boxW) / 2;
      const by = centerY - boxH / 2;

      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.strokeStyle = theme.cardStroke;
      ctx.lineWidth = Math.max(2, u * 0.2);
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, u * 2);
      ctx.fill();
      ctx.stroke();

      ["#ef4444", "#f59e0b", "#22c55e"].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(bx + u * 3 + i * u * 2.6, by + u * 3, u * 0.7, 0, Math.PI * 2);
        ctx.fill();
      });

      let ly = by + u * 9.5;
      lines.forEach((line, i) => {
        ctx.fillStyle = i === 0 ? accent : theme.ink;
        ctx.font = `600 ${Math.round(u * 2.2)}px ${theme.fontMono}`;
        ctx.fillText(line, bx + u * 3.5, ly, boxW - u * 7);
        ly += u * 4.2;
      });
      break;
    }

    case "dark-futuristic": {
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = Math.max(2, u * 0.24);
      ctx.beginPath();
      ctx.arc(anchorX, centerY, u * 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = theme.accent2;
      ctx.beginPath();
      ctx.arc(anchorX, centerY, u * 36, -Math.PI * 0.35, Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(u * 2.0)}px ${theme.fontMono}`;
      ctx.fillText(`// ${name}`, anchorX, centerY - u * 12);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 13)}px ${theme.fontDisplay}`;
      ctx.fillText(showCommits ? g.totalCommits.toLocaleString() : `${opts.report.year}`, anchorX, centerY + u * 4);
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(u * 2.2)}px ${theme.fontMono}`;
      ctx.fillText(statTokens.slice(1).join("   //   "), anchorX, centerY + u * 12);
      break;
    }

    case "developer-dashboard": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 5.0)}px ${theme.fontDisplay}`;
      ctx.fillText(`${name} — ${opts.report.year}`, anchorX, padTop + u * 8);
      ctx.textAlign = "left";
      const stats = [
        showCommits ? ["COMMITS", g.totalCommits.toLocaleString()] : null,
        showActiveDays ? ["ACTIVE DAYS", `${g.activeDays}`] : null,
        showStreak ? ["STREAK", `${a.longestStreak.length} days`] : null,
        showLanguage ? ["TOP LANG", topLang] : null,
        showRepo ? ["TOP REPO", topRepo] : null,
        ["PEAK MONTH", peakMonth],
      ].filter(Boolean) as [string, string][];

      const cols = w > h ? 3 : 2;
      const rows = Math.ceil(stats.length / cols);
      const bw = (innerW - u * 3 * (cols - 1)) / cols;
      const bh = u * 15;
      const sy = centerY - (rows * bh + (rows - 1) * u * 3) / 2 + u * 4;
      stats.forEach(([label, val], i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = padX + col * (bw + u * 3);
        const y = sy + row * (bh + u * 3);
        ctx.fillStyle = theme.cardBg;
        ctx.strokeStyle = theme.cardStroke;
        ctx.lineWidth = Math.max(1.5, u * 0.15);
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, u * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = theme.muted;
        ctx.font = `700 ${Math.round(u * 1.7)}px ${theme.fontBody}`;
        ctx.fillText(label, x + u * 2.5, y + bh * 0.34);
        ctx.fillStyle = theme.ink;
        ctx.font = `800 ${Math.round(u * 4.0)}px ${theme.fontDisplay}`;
        ctx.fillText(val, x + u * 2.5, y + bh * 0.74, bw - u * 5);
      });
      break;
    }

    case "gradient-abstract":
    case "minimal-stats":
    default: {
      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(u * 2.0)}px ${theme.fontBody}`;
      ctx.fillText(name.toUpperCase(), anchorX, centerY - u * 11);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 10)}px ${theme.fontDisplay}`;
      ctx.fillText(showCommits ? `${g.totalCommits.toLocaleString()} commits` : `${opts.report.year} in Code`, anchorX, centerY + u * 2);
      if (statTokens.length > 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(u * 2.4)}px ${theme.fontBody}`;
        ctx.fillText(statTokens.join("   •   "), anchorX, centerY + u * 10);
      }
      if (showQuote) {
        ctx.fillStyle = theme.faint;
        ctx.font = `500 ${Math.round(u * 1.95)}px ${theme.fontBody}`;
        ctx.fillText(quote, anchorX, centerY + u * 16);
      }
      break;
    }
  }

  if (opts.showBranding) {
    ctx.textAlign = "right";
    ctx.fillStyle = theme.faint;
    ctx.font = `600 ${Math.round(u * 1.55)}px ${theme.fontBody}`;
    ctx.fillText("GIT WRAPPED • RK_TechPulse", w - padX, h - padBottom * 0.5);
  }

  return canvas;
}
