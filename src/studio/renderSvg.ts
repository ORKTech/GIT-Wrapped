import type { WrappedReport } from "../types/models";
import { getStudioTheme, type ShareCardId, type StudioThemeId } from "./themes";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface VectorSvgOptions {
  report: WrappedReport;
  cardId: ShareCardId;
  themeId: StudioThemeId;
  width: number;
  height: number;
  accentOverride?: string;
  customName?: string;
  customSubtitle?: string;
  hideRepoNames: boolean;
  hideAuthors: boolean;
  hideBranding: boolean;
  showWatermark: boolean;
  showCommits?: boolean;
  showStreak?: boolean;
  showLanguages?: boolean;
}

/**
 * Generates a true, resolution-independent vector SVG export matching the selected theme and dimensions.
 * Never embeds raster screenshots inside SVG.
 */
export function renderShareCardToSvg(opts: VectorSvgOptions): string {
  const { width: w, height: h, report } = opts;
  const theme = getStudioTheme(opts.themeId);
  const accent = opts.accentOverride?.trim() || theme.accent;
  const u = Math.min(w, h) / 100;
  const pad = Math.round(Math.max(44, u * 7));
  const innerW = w - pad * 2;
  const g = report.analytics.general;
  const a = report.analytics.activity;

  const topRepo = opts.hideRepoNames
    ? "Private Repository"
    : report.analytics.mostActiveRepository?.name ?? "—";
  const topLang = report.analytics.languages[0]?.language ?? "—";
  const heading =
    opts.customName?.trim() ||
    (opts.hideAuthors ? `${report.year} in Code` : `My ${report.year} Git Year`);
  const subtitle = opts.customSubtitle?.trim() || report.developerPersona;

  const defs = `
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}"/>
      <stop offset="55%" stop-color="${theme.bgMid}"/>
      <stop offset="100%" stop-color="${theme.bgEnd}"/>
    </linearGradient>
    <radialGradient id="orb1" cx="84%" cy="16%" r="52%">
      <stop offset="0%" stop-color="${theme.orb1}"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </radialGradient>
    <radialGradient id="orb2" cx="16%" cy="84%" r="48%">
      <stop offset="0%" stop-color="${theme.orb2}"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
    </radialGradient>
  </defs>`;

  let decor = "";
  if (theme.layoutStyle === "editorial") {
    decor = `<rect x="${w * 0.03}" y="${h * 0.03}" width="${w * 0.94}" height="${h * 0.94}" fill="none" stroke="${theme.divider}" stroke-width="2"/>`;
  } else if (theme.layoutStyle === "cyberpunk") {
    decor = `<line x1="${pad}" y1="${pad + u * 4.5}" x2="${w - pad}" y2="${pad + u * 4.5}" stroke="${theme.accent2}" stroke-width="2" opacity="0.6"/>`;
  } else if (theme.layoutStyle === "terminal") {
    decor = `<rect x="${pad * 0.7}" y="${pad * 0.7}" width="${w - pad * 1.4}" height="${h - pad * 1.4}" rx="18" fill="none" stroke="${theme.cardStroke}" stroke-width="2"/>
    <circle cx="${pad * 0.7 + 28}" cy="${pad * 0.7 + 26}" r="7" fill="#ef4444"/>
    <circle cx="${pad * 0.7 + 52}" cy="${pad * 0.7 + 26}" r="7" fill="#f59e0b"/>
    <circle cx="${pad * 0.7 + 76}" cy="${pad * 0.7 + 26}" r="7" fill="#22c55e"/>`;
  }

  let body = "";
  const heroY = pad + u * 22;

  if (opts.cardId === "total-commits") {
    body = `
      <text x="${pad}" y="${heroY - u * 4}" fill="${accent}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.3}" font-weight="800" letter-spacing="3">TOTAL COMMITS</text>
      <text x="${pad}" y="${heroY + u * 22}" fill="${theme.ink}" font-family="${esc(theme.fontDisplay)}" font-size="${u * 22}" font-weight="900">${esc(g.totalCommits.toLocaleString())}</text>
      <text x="${pad}" y="${heroY + u * 31}" fill="${theme.muted}" font-family="${esc(theme.fontBody)}" font-size="${u * 3.1}">${esc(report.narrativeHeadline || "Countless iterations. One year of building.")}</text>`;
  } else if (opts.cardId === "heatmap" && a.daily.length > 0) {
    const cols = 53;
    const rows = 7;
    const gap = Math.max(2, u * 0.32);
    const cell = Math.min((innerW - gap * (cols - 1)) / cols, (h * 0.42 - gap * (rows - 1)) / rows);
    const gx = pad + (innerW - (cols * cell + (cols - 1) * gap)) / 2;
    const gy = pad + u * 26;
    const cells = a.daily
      .map((d, i) => {
        const col = Math.floor(i / 7);
        const row = i % 7;
        const opacity = d.level === 0 ? 0.25 : [0.2, 0.42, 0.65, 0.84, 1.0][d.level] ?? 0.3;
        const fill = d.level === 0 ? theme.cardStroke : accent;
        return `<rect x="${(gx + col * (cell + gap)).toFixed(1)}" y="${(gy + row * (cell + gap)).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="3" fill="${fill}" opacity="${opacity}"/>`;
      })
      .join("");
    body = `
      <text x="${pad}" y="${pad + u * 16}" fill="${theme.ink}" font-family="${esc(theme.fontDisplay)}" font-size="${u * 6.4}" font-weight="900">Commit Activity Heatmap</text>
      <text x="${pad}" y="${pad + u * 21}" fill="${theme.muted}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.2}">${g.activeDays} active days • ${g.totalCommits.toLocaleString()} commits</text>
      ${cells}`;
  } else if (opts.cardId === "languages") {
    const langs = report.analytics.languages.slice(0, 6);
    const rows = langs
      .map((l, i) => {
        const y = pad + u * 28 + i * u * 9.5;
        const bw = Math.max(12, (l.percentage / 100) * innerW);
        return `
        <text x="${pad}" y="${y}" fill="${theme.ink}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.6}" font-weight="700">${esc(l.language)}</text>
        <text x="${w - pad}" y="${y}" text-anchor="end" fill="${theme.muted}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.3}">${l.percentage.toFixed(1)}%</text>
        <rect x="${pad}" y="${y + u * 1.4}" width="${innerW}" height="${u * 1.9}" rx="${u}" fill="${theme.cardStroke}"/>
        <rect x="${pad}" y="${y + u * 1.4}" width="${bw.toFixed(1)}" height="${u * 1.9}" rx="${u}" fill="${esc(l.color || accent)}"/>`;
      })
      .join("");
    body = `
      <text x="${pad}" y="${pad + u * 16}" fill="${theme.ink}" font-family="${esc(theme.fontDisplay)}" font-size="${u * 6.2}" font-weight="900">Programming Languages</text>
      <text x="${pad}" y="${pad + u * 21}" fill="${theme.muted}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.2}">Estimated from modified source files</text>
      ${rows}`;
  } else {
    const stats = [
      opts.showCommits !== false ? ["COMMITS", g.totalCommits.toLocaleString()] : null,
      ["ACTIVE DAYS", `${g.activeDays}`],
      opts.showStreak !== false ? ["LONGEST STREAK", `${a.longestStreak.length} days`] : null,
      opts.showLanguages !== false ? ["TOP LANGUAGE", topLang] : ["TOP REPO", topRepo],
    ].filter(Boolean) as [string, string][];

    const bw = (innerW - u * 2.5) / 2;
    const bh = u * 15;
    const gy = pad + u * 29;
    const cards = stats
      .slice(0, 4)
      .map(([label, val], i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = pad + col * (bw + u * 2.5);
        const y = gy + row * (bh + u * 2.5);
        return `
        <rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${u * 1.8}" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.5"/>
        <text x="${x + u * 2.6}" y="${y + bh * 0.36}" fill="${theme.muted}" font-family="${esc(theme.fontBody)}" font-size="${u * 1.8}" font-weight="700" letter-spacing="1.5">${esc(label)}</text>
        <text x="${x + u * 2.6}" y="${y + bh * 0.74}" fill="${theme.ink}" font-family="${esc(theme.fontDisplay)}" font-size="${u * 4.4}" font-weight="800">${esc(val)}</text>`;
      })
      .join("");

    body = `
      <text x="${pad}" y="${pad + u * 16}" fill="${theme.ink}" font-family="${esc(theme.fontDisplay)}" font-size="${u * 6.8}" font-weight="900">${esc(heading)}</text>
      <text x="${pad}" y="${pad + u * 22}" fill="${theme.muted}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.5}">${esc(subtitle)} • ${esc(topRepo)}</text>
      ${cards}`;
  }

  const footer = !opts.hideBranding
    ? `<text x="${pad}" y="${h - pad * 0.6}" fill="${theme.faint}" font-family="${esc(theme.fontBody)}" font-size="${u * 1.8}" font-weight="600">Git Wrapped</text>` +
      (opts.showWatermark
        ? `<text x="${w - pad}" y="${h - pad * 0.6}" text-anchor="end" fill="${theme.faint}" font-family="${esc(theme.fontBody)}" font-size="${u * 1.7}" font-weight="600">${esc(String(report.year))}</text>`
        : "")
    : "";

  const eyebrowText =
    theme.layoutStyle === "terminal"
      ? `$ git-wrapped --year ${report.year}`
      : `GIT WRAPPED • ${report.year}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  ${defs}
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect width="${w}" height="${h}" fill="url(#orb1)"/>
  <rect width="${w}" height="${h}" fill="url(#orb2)"/>
  ${decor}
  <text x="${pad}" y="${pad + u * 2.8}" fill="${accent}" font-family="${esc(theme.fontBody)}" font-size="${u * 2.0}" font-weight="800" letter-spacing="2.5">${esc(eyebrowText)}</text>
  ${body}
  ${footer}
</svg>`;
}
