import type { WrappedReport } from "../types/models";
import { getStudioTheme, type ShareCardId, type StudioTheme, type StudioThemeId } from "./themes";

export interface CardRenderOptions {
  report: WrappedReport;
  cardId: ShareCardId;
  themeId: StudioThemeId;
  width: number;
  height: number;
  scale?: number; // 1, 2, 3
  accentOverride?: string;
  fontOverride?: string;
  customName?: string;
  customSubtitle?: string;
  hideRepoNames: boolean;
  hideAuthors: boolean;
  hideBranding: boolean;
  showWatermark: boolean;
  // Granular element toggles
  showCommits?: boolean;
  showActiveDays?: boolean;
  showStreak?: boolean;
  showLanguages?: boolean;
  showRepo?: boolean;
}

export function drawThemeBackground(
  ctx: CanvasRenderingContext2D,
  theme: StudioTheme,
  w: number,
  h: number,
  accent: string
) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(0.55, theme.bgMid);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (theme.layoutStyle === "wrapped") {
    // Bold kinetic radial glow composition
    const drawOrb = (cx: number, cy: number, r: number, color: string) => {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    };
    drawOrb(w * 0.85, h * 0.14, Math.max(w, h) * 0.52, theme.orb1);
    drawOrb(w * 0.14, h * 0.88, Math.max(w, h) * 0.48, theme.orb2);
    drawOrb(w * 0.56, h * 0.54, Math.max(w, h) * 0.42, theme.orb3);
    // Subtle angled geometric ribbon
    ctx.save();
    ctx.translate(w * 0.72, -h * 0.12);
    ctx.rotate(Math.PI / 7);
    ctx.fillStyle = "rgba(255,255,255,0.035)";
    ctx.fillRect(0, 0, w * 0.22, h * 1.6);
    ctx.restore();
  } else if (theme.layoutStyle === "github") {
    // Subtle charcoal dot grid + top green ambient halo
    const halo = ctx.createRadialGradient(w * 0.82, h * 0.08, 0, w * 0.82, h * 0.08, Math.max(w, h) * 0.48);
    halo.addColorStop(0, theme.orb1);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.fillStyle = "rgba(139,148,158,0.09)";
    const step = Math.max(30, Math.round(Math.min(w, h) / 22));
    for (let x = step / 2; x < w; x += step) {
      for (let y = step / 2; y < h; y += step) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.restore();
  } else if (theme.layoutStyle === "cyberpunk") {
    // Neon grid + corner HUD brackets
    ctx.save();
    ctx.strokeStyle = "rgba(0,245,255,0.085)";
    ctx.lineWidth = Math.max(1, w / 1000);
    const step = Math.max(40, Math.round(Math.min(w, h) / 14));
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const g1 = ctx.createRadialGradient(w * 0.9, h * 0.12, 0, w * 0.9, h * 0.12, Math.max(w, h) * 0.45);
    g1.addColorStop(0, theme.orb1);
    g1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);
    // Sharp corner HUD brackets
    const m = Math.round(Math.min(w, h) * 0.04);
    const bl = Math.round(Math.min(w, h) * 0.06);
    ctx.strokeStyle = theme.accent2;
    ctx.lineWidth = Math.max(2, w / 460);
    ctx.beginPath();
    ctx.moveTo(m, m + bl); ctx.lineTo(m, m); ctx.lineTo(m + bl, m);
    ctx.moveTo(w - m - bl, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + bl);
    ctx.moveTo(m, h - m - bl); ctx.lineTo(m, h - m); ctx.lineTo(m + bl, h - m);
    ctx.moveTo(w - m - bl, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - bl);
    ctx.stroke();
    ctx.restore();
  } else if (theme.layoutStyle === "editorial") {
    // Magazine hairline outer frame + top rule
    ctx.save();
    const m = Math.round(Math.min(w, h) * 0.04);
    ctx.strokeStyle = theme.divider;
    ctx.lineWidth = Math.max(1.5, w / 700);
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
    ctx.fillStyle = accent;
    ctx.fillRect(m, m, Math.min(180, w * 0.16), Math.max(4, h / 180));
    ctx.restore();
  } else if (theme.layoutStyle === "terminal") {
    // Authentic shell window frame with subtle scanlines
    ctx.save();
    ctx.fillStyle = "rgba(34,197,94,0.03)";
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
    const m = Math.round(Math.min(w, h) * 0.038);
    ctx.strokeStyle = theme.cardStroke;
    ctx.lineWidth = Math.max(1.5, w / 650);
    ctx.beginPath();
    ctx.roundRect(m, m, w - m * 2, h - m * 2, Math.max(12, m * 0.55));
    ctx.stroke();
    // Window chrome dots
    const dotY = m + Math.max(20, m * 0.72);
    ["#ef4444", "#f59e0b", "#22c55e"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(m + 26 + i * 24, dotY, Math.max(5, Math.min(w, h) * 0.008), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = theme.divider;
    ctx.beginPath();
    ctx.moveTo(m, dotY + 20);
    ctx.lineTo(w - m, dotY + 20);
    ctx.stroke();
    ctx.restore();
  } else {
    // Minimal Premium: ultra-subtle architectural halo & single hairline rule
    const g = ctx.createRadialGradient(w * 0.5, h * 0.0, 0, w * 0.5, h * 0.0, Math.max(w, h) * 0.65);
    g.addColorStop(0, theme.orb1);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

export function renderShareCardToCanvas(opts: CardRenderOptions): HTMLCanvasElement {
  const scale = Math.min(3, Math.max(1, opts.scale ?? 1));
  const w = opts.width;
  const h = opts.height;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  const theme = getStudioTheme(opts.themeId);
  const accent = opts.accentOverride?.trim() || theme.accent;
  const displayFont = opts.fontOverride?.trim() || theme.fontDisplay;
  const bodyFont = opts.fontOverride?.trim() || theme.fontBody;
  const monoFont = theme.fontMono;

  drawThemeBackground(ctx, theme, w, h, accent);

  const u = Math.min(w, h) / 100;
  const isTerminal = theme.layoutStyle === "terminal";
  const isEditorial = theme.layoutStyle === "editorial";
  const isMinimal = theme.layoutStyle === "minimal";
  const isPortrait = h > w * 1.15;
  const isWide = w > h * 1.65;

  const pad = Math.round(Math.max(42, u * (isTerminal ? 9 : 7.5)));
  const topOffset = isTerminal ? pad + u * 4.5 : pad;
  const innerW = w - pad * 2;

  const g = opts.report.analytics.general;
  const a = opts.report.analytics.activity;
  const topRepoName = opts.hideRepoNames
    ? "Private Repository"
    : opts.report.analytics.mostActiveRepository?.name ?? "—";
  const topLang = opts.report.analytics.languages[0]?.language ?? "—";

  const showCommits = opts.showCommits !== false;
  const showActiveDays = opts.showActiveDays !== false;
  const showStreak = opts.showStreak !== false;
  const showLanguages = opts.showLanguages !== false;
  const showRepo = opts.showRepo !== false;

  const heading =
    opts.customName?.trim() ||
    (opts.hideAuthors ? `${opts.report.year} in Code` : `My ${opts.report.year} Git Year`);
  const subtitle = opts.customSubtitle?.trim() || opts.report.developerPersona;

  // Eyebrow / header line tailored per theme family
  ctx.fillStyle = accent;
  ctx.font = `800 ${Math.round(u * 2.0)}px ${isTerminal ? monoFont : bodyFont}`;
  const eyebrow = isTerminal
    ? `$ git-wrapped --year ${opts.report.year} --card ${opts.cardId}`
    : isEditorial
      ? `ISSUE ${opts.report.year}  ·  ANNUAL CODE REVIEW`
      : `GIT WRAPPED  •  ${opts.report.year}`;
  ctx.fillText(eyebrow, pad, topOffset + u * 2.2);

  if (isEditorial || isMinimal) {
    ctx.strokeStyle = theme.divider;
    ctx.lineWidth = Math.max(1, u * 0.14);
    ctx.beginPath();
    ctx.moveTo(pad, topOffset + u * 4.4);
    ctx.lineTo(w - pad, topOffset + u * 4.4);
    ctx.stroke();
  }

  const cardTop = topOffset + u * 7.5;
  const contentH = h - cardTop - pad - u * 4;

  const drawStatBlock = (x: number, y: number, bw: number, bh: number, label: string, value: string, valueColor = theme.ink) => {
    if (isEditorial || isMinimal) {
      // Clean borderless typographic block with single top accent rule
      ctx.strokeStyle = theme.divider;
      ctx.lineWidth = Math.max(1.2, u * 0.15);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + bw, y);
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(Math.min(u * 2.25, bh * 0.21))}px ${bodyFont}`;
      ctx.fillText(label, x, y + bh * 0.30);

      ctx.fillStyle = valueColor;
      ctx.font = `900 ${Math.round(Math.min(u * 6.0, bh * 0.48))}px ${displayFont}`;
      ctx.fillText(value, x, y + bh * 0.78, bw - u);
      return;
    }

    ctx.fillStyle = theme.cardBg;
    ctx.strokeStyle = theme.cardStroke;
    ctx.lineWidth = Math.max(1.5, u * 0.15);
    const radius = theme.layoutStyle === "cyberpunk" ? Math.round(u * 0.6) : Math.round(u * 2.0);
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, radius);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.muted;
    ctx.font = `700 ${Math.round(Math.min(u * 2.25, bh * 0.22))}px ${isTerminal ? monoFont : bodyFont}`;
    ctx.fillText(label, x + u * 2.8, y + bh * 0.35);

    ctx.fillStyle = valueColor;
    ctx.font = `900 ${Math.round(Math.min(u * 5.6, bh * 0.45))}px ${displayFont}`;
    ctx.fillText(value, x + u * 2.8, y + bh * 0.77, bw - u * 5.2);
  };

  const wrapText = (text: string, x: number, y: number, maxW: number, lineH: number) => {
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = word;
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, cy);
    return cy;
  };

  const drawHeatmap = (gx: number, gy: number, gw: number, gh: number) => {
    if (a.daily.length === 0) return;
    const cols = 53;
    const rows = 7;
    const gap = Math.max(2, u * 0.30);
    const cell = Math.min((gw - gap * (cols - 1)) / cols, (gh - gap * (rows - 1)) / rows);
    const totalW = cols * cell + (cols - 1) * gap;
    const sx = gx + (gw - totalW) / 2;
    const palette =
      theme.layoutStyle === "github"
        ? ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"]
        : [theme.cardStroke, accent, accent, accent, theme.accent2 || accent];
    a.daily.forEach((d, idx) => {
      const col = Math.floor(idx / 7);
      const row = idx % 7;
      ctx.fillStyle = palette[d.level] ?? palette[0];
      ctx.globalAlpha =
        theme.layoutStyle === "github"
          ? 1
          : d.level === 0
            ? 0.24
            : [0.24, 0.38, 0.62, 0.84, 1.0][d.level] ?? 0.5;
      ctx.beginPath();
      ctx.roundRect(sx + col * (cell + gap), gy + row * (cell + gap), cell, cell, Math.max(1.5, cell * 0.18));
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  // Switch composition per card (16 unique cards!)
  switch (opts.cardId) {
    case "total-commits": {
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(u * 2.8)}px ${bodyFont}`;
      ctx.fillText(heading, pad, cardTop + u * 4);

      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(isPortrait ? u * 23 : isWide ? u * 22 : u * 24)}px ${displayFont}`;
      ctx.fillText(g.totalCommits.toLocaleString(), pad, cardTop + contentH * 0.56);

      ctx.fillStyle = accent;
      ctx.font = `800 ${Math.round(u * 4.5)}px ${displayFont}`;
      ctx.fillText("commits recorded", pad, cardTop + contentH * 0.71);

      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(u * 2.3)}px ${bodyFont}`;
      wrapText(
        opts.report.narrativeHeadline ||
          `${g.totalCommits.toLocaleString()} commits. Countless iterations. One year of building.`,
        pad,
        cardTop + contentH * 0.82,
        innerW * 0.88,
        u * 3.4
      );
      break;
    }

    case "peak-month":
    case "monthly-comparison": {
      const peak = a.mostActiveMonth;
      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText(
        opts.cardId === "peak-month" ? "MOST PRODUCTIVE MONTH" : "MONTHLY ACTIVITY COMPARISON",
        pad,
        cardTop + u * 3
      );
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * (isWide ? 9.5 : 11.5))}px ${displayFont}`;
      ctx.fillText(peak?.label ?? "—", pad, cardTop + contentH * 0.31);
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(u * 2.3)}px ${bodyFont}`;
      wrapText(
        opts.report.peakMonthNarrative ||
          (peak ? `${peak.commits.toLocaleString()} commits in ${peak.label}.` : "No monthly peak available."),
        pad,
        cardTop + contentH * 0.42,
        innerW * 0.85,
        u * 3.2
      );
      const cy = cardTop + contentH * 0.58;
      const ch = contentH * 0.36;
      const maxC = Math.max(1, ...a.monthly.map((m) => m.commits));
      const bw = innerW / 12;
      a.monthly.forEach((m, i) => {
        const bh = Math.max(4, (m.commits / maxC) * (ch - u * 4.5));
        const isPeak = m.label === peak?.label;
        ctx.fillStyle = isPeak ? accent : theme.cardStroke;
        ctx.beginPath();
        ctx.roundRect(pad + i * bw + 4, cy + ch - u * 4 - bh, bw - 8, bh, isMinimal ? 2 : 6);
        ctx.fill();
        ctx.fillStyle = isPeak ? theme.ink : theme.faint;
        ctx.font = `700 ${Math.round(u * 1.45)}px ${bodyFont}`;
        ctx.textAlign = "center";
        ctx.fillText(m.label.slice(0, 3), pad + i * bw + bw / 2, cy + ch - u * 1);
      });
      ctx.textAlign = "left";
      break;
    }

    case "active-weekday": {
      const peak = a.mostActiveWeekday;
      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText("MOST PRODUCTIVE WEEKDAY", pad, cardTop + u * 3);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 11)}px ${displayFont}`;
      ctx.fillText(peak?.label ?? "—", pad, cardTop + contentH * 0.32);

      const cy = cardTop + contentH * 0.46;
      const ch = contentH * 0.46;
      const maxC = Math.max(1, ...a.weekdayDistribution.map((d) => d.commits));
      const bw = innerW / 7;
      a.weekdayDistribution.forEach((d, i) => {
        const bh = Math.max(6, (d.commits / maxC) * (ch - u * 5));
        const isPeak = d.label === peak?.label;
        ctx.fillStyle = isPeak ? accent : theme.accent2;
        ctx.globalAlpha = isPeak ? 1 : 0.35;
        ctx.beginPath();
        ctx.roundRect(pad + i * bw + 8, cy + ch - u * 4.2 - bh, bw - 16, bh, 8);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = isPeak ? theme.ink : theme.muted;
        ctx.font = `700 ${Math.round(u * 1.8)}px ${bodyFont}`;
        ctx.textAlign = "center";
        ctx.fillText(d.label.slice(0, 3), pad + i * bw + bw / 2, cy + ch - u * 1.2);
      });
      ctx.textAlign = "left";
      break;
    }

    case "peak-hour": {
      const peak = a.mostActiveHour;
      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText("MOST PRODUCTIVE HOUR (AUTHOR TIMESTAMPS)", pad, cardTop + u * 3);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 11)}px ${displayFont}`;
      ctx.fillText(peak?.label ?? "N/A", pad, cardTop + contentH * 0.32);
      if (a.hourDistribution.length > 0) {
        const cy = cardTop + contentH * 0.46;
        const ch = contentH * 0.44;
        const maxC = Math.max(1, ...a.hourDistribution.map((d) => d.commits));
        const bw = innerW / 24;
        a.hourDistribution.forEach((d, i) => {
          const bh = Math.max(3, (d.commits / maxC) * (ch - u * 4));
          const isPeak = d.label === peak?.label;
          ctx.fillStyle = isPeak ? accent : theme.accent2;
          ctx.globalAlpha = isPeak ? 1 : 0.4;
          ctx.fillRect(pad + i * bw + 2, cy + ch - u * 3 - bh, Math.max(3, bw - 4), bh);
        });
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = theme.faint;
      ctx.font = `500 ${Math.round(u * 1.7)}px ${bodyFont}`;
      ctx.fillText("Derived from commit author timestamps only — not hours worked.", pad, cardTop + contentH * 0.96);
      break;
    }

    case "consistency": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 6.2)}px ${displayFont}`;
      ctx.fillText("Contribution Consistency", pad, cardTop + u * 6);
      const bw = (innerW - u * 2.5) / (isWide ? 3 : 2);
      const bh = contentH * 0.34;
      drawStatBlock(pad, cardTop + u * 14, bw, bh, "ACTIVE DAYS", `${g.activeDays}`, accent);
      drawStatBlock(pad + bw + u * 2.5, cardTop + u * 14, bw, bh, "ACTIVE WEEKS", `${g.activeWeeks}`);
      if (isWide) {
        drawStatBlock(pad + (bw + u * 2.5) * 2, cardTop + u * 14, bw, bh, "ACTIVE MONTHS", `${g.activeMonths}`);
      } else {
        drawStatBlock(pad, cardTop + u * 14 + bh + u * 2.5, bw, bh, "ACTIVE MONTHS", `${g.activeMonths}`);
        drawStatBlock(pad + bw + u * 2.5, cardTop + u * 14 + bh + u * 2.5, bw, bh, "AVG / ACTIVE DAY", g.averageCommitsPerActiveDay.toFixed(1));
      }
      break;
    }

    case "longest-streak": {
      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText("LONGEST CONTRIBUTION STREAK", pad, cardTop + u * 3);
      ctx.fillStyle = accent;
      ctx.font = `900 ${Math.round(u * 25)}px ${displayFont}`;
      ctx.fillText(`${a.longestStreak.length}`, pad, cardTop + contentH * 0.56);
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 4.8)}px ${displayFont}`;
      ctx.fillText("consecutive active days", pad, cardTop + contentH * 0.72);
      if (a.longestStreak.startDate && a.longestStreak.endDate) {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(u * 2.3)}px ${bodyFont}`;
        ctx.fillText(`${a.longestStreak.startDate}  →  ${a.longestStreak.endDate}`, pad, cardTop + contentH * 0.84);
      }
      break;
    }

    case "heatmap": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 5.8)}px ${displayFont}`;
      ctx.fillText("Commit Activity Heatmap", pad, cardTop + u * 5.5);
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText(`${g.activeDays} active days • ${g.totalCommits.toLocaleString()} commits in ${opts.report.year}`, pad, cardTop + u * 10);
      drawHeatmap(pad, cardTop + contentH * 0.30, innerW, contentH * 0.58);
      break;
    }

    case "languages": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 6.0)}px ${displayFont}`;
      ctx.fillText("Language Breakdown", pad, cardTop + u * 5.8);
      const langs = opts.report.analytics.languages.slice(0, 6);
      let y = cardTop + u * 15;
      const step = Math.min(u * 10, (contentH - u * 16) / Math.max(1, langs.length));
      for (const l of langs) {
        ctx.fillStyle = theme.ink;
        ctx.font = `700 ${Math.round(u * 2.6)}px ${bodyFont}`;
        ctx.fillText(l.language, pad, y);
        ctx.fillStyle = theme.muted;
        ctx.textAlign = "right";
        ctx.fillText(`${l.percentage.toFixed(1)}%`, w - pad, y);
        ctx.textAlign = "left";
        ctx.fillStyle = theme.cardStroke;
        ctx.beginPath();
        ctx.roundRect(pad, y + u * 1.4, innerW, u * 1.9, u);
        ctx.fill();
        ctx.fillStyle = l.color || accent;
        ctx.beginPath();
        ctx.roundRect(pad, y + u * 1.4, Math.max(u * 1.8, (l.percentage / 100) * innerW), u * 1.9, u);
        ctx.fill();
        y += step;
      }
      break;
    }

    case "repositories": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 5.8)}px ${displayFont}`;
      ctx.fillText("Repository Breakdown", pad, cardTop + u * 5.5);
      const repos = opts.report.analytics.repositories.slice(0, isWide ? 4 : 5);
      let y = cardTop + u * 13;
      const step = Math.min(u * 13, (contentH - u * 13) / Math.max(1, repos.length));
      repos.forEach((r, i) => {
        const label = opts.hideRepoNames ? `Repository #${i + 1}` : r.name;
        drawStatBlock(pad, y, innerW, step * 0.80, `#${i + 1} • ${r.percentage.toFixed(1)}% SHARE`, `${label}  —  ${r.commits.toLocaleString()} commits`);
        y += step;
      });
      break;
    }

    case "biggest-project": {
      const top = opts.report.analytics.mostActiveRepository;
      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText("MOST ACTIVE REPOSITORY", pad, cardTop + u * 3);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 8.0)}px ${displayFont}`;
      ctx.fillText(topRepoName, pad, cardTop + contentH * 0.34, innerW);
      const bw = (innerW - u * 2.5) / 2;
      const bh = contentH * 0.28;
      drawStatBlock(pad, cardTop + contentH * 0.50, bw, bh, "COMMITS", (top?.commits ?? 0).toLocaleString(), accent);
      drawStatBlock(pad + bw + u * 2.5, cardTop + contentH * 0.50, bw, bh, "ACTIVE DAYS", `${top?.activeDays ?? 0}`);
      break;
    }

    case "timeline": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 5.8)}px ${displayFont}`;
      ctx.fillText("Development Timeline", pad, cardTop + u * 5.5);
      const items: [string, string][] = [];
      if (opts.report.analytics.firstCommit) {
        items.push(["FIRST RECORDED COMMIT", `${opts.report.analytics.firstCommit.date} — ${opts.report.analytics.firstCommit.summary}`]);
      }
      if (opts.report.analytics.largestCommit) {
        items.push(["LARGEST COMMIT", `+${opts.report.analytics.largestCommit.additions}/-${opts.report.analytics.largestCommit.deletions} — ${opts.report.analytics.largestCommit.summary}`]);
      }
      if (opts.report.analytics.lastCommit) {
        items.push(["LATEST RECORDED COMMIT", `${opts.report.analytics.lastCommit.date} — ${opts.report.analytics.lastCommit.summary}`]);
      }
      if (items.length === 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(u * 2.5)}px ${bodyFont}`;
        ctx.fillText("Timeline commits unavailable for this report source.", pad, cardTop + contentH * 0.45);
      } else {
        const bh = Math.min(u * 18, (contentH - u * 14) / items.length - u * 2);
        items.forEach(([label, val], i) => {
          drawStatBlock(pad, cardTop + u * 13 + i * (bh + u * 2.5), innerW, bh, label, val);
        });
      }
      break;
    }

    case "personality": {
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${bodyFont}`;
      ctx.fillText("CODING PERSONALITY", pad, cardTop + u * 3);
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(u * 7.6)}px ${displayFont}`;
      wrapText(opts.report.developerPersona, pad, cardTop + u * 13, innerW, u * 8.6);
      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(u * 2.4)}px ${bodyFont}`;
      let y = wrapText(opts.report.developerPersonaDescription, pad, cardTop + contentH * 0.46, innerW, u * 3.5);
      y += u * 5;
      ctx.fillStyle = theme.ink;
      ctx.font = `600 ${Math.round(u * 2.0)}px ${bodyFont}`;
      (opts.report.personaReasons ?? []).slice(0, 3).forEach((reason) => {
        ctx.fillText(`• ${reason}`, pad, y, innerW);
        y += u * 3.4;
      });
      break;
    }

    case "yearly-stats": {
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 5.8)}px ${displayFont}`;
      ctx.fillText("Yearly Developer Statistics", pad, cardTop + u * 5.5);
      const cols = isWide ? 3 : 2;
      const stats: [string, string][] = [
        ["TOTAL COMMITS", g.totalCommits.toLocaleString()],
        ["ACTIVE DAYS", `${g.activeDays}`],
        ["REPOSITORIES", `${g.totalRepositories}`],
        ["LINES ADDED", `+${g.totalAdditions.toLocaleString()}`],
        ["LINES REMOVED", `-${g.totalDeletions.toLocaleString()}`],
        ["FILES MODIFIED", `${g.totalFilesModified.toLocaleString()}`],
      ];
      const bw = (innerW - u * 2.4 * (cols - 1)) / cols;
      const rows = Math.ceil(stats.length / cols);
      const bh = Math.min(u * 20, (contentH - u * 13) / rows - u * 2);
      stats.forEach(([label, val], i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        drawStatBlock(pad + col * (bw + u * 2.4), cardTop + u * 12 + row * (bh + u * 2.2), bw, bh, label, val, i === 0 ? accent : theme.ink);
      });
      break;
    }

    case "achievements": {
      const unlocked = opts.report.achievements.filter((x) => x.unlocked);
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${Math.round(u * 5.8)}px ${displayFont}`;
      ctx.fillText(`${unlocked.length} Achievements Unlocked`, pad, cardTop + u * 5.5);
      const list = unlocked.slice(0, isPortrait ? 6 : 4);
      if (list.length === 0) {
        ctx.fillStyle = theme.muted;
        ctx.font = `500 ${Math.round(u * 2.4)}px ${bodyFont}`;
        ctx.fillText("No unlocked achievements for this dataset yet.", pad, cardTop + contentH * 0.45);
      } else {
        const cols = isPortrait ? 1 : 2;
        const bw = (innerW - u * 2.4 * (cols - 1)) / cols;
        const rows = Math.ceil(list.length / cols);
        const bh = Math.min(u * 17, (contentH - u * 13) / rows - u * 2);
        list.forEach((ach, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          drawStatBlock(pad + col * (bw + u * 2.4), cardTop + u * 12 + row * (bh + u * 2.2), bw, bh, ach.rarity.toUpperCase(), ach.name, accent);
        });
      }
      break;
    }

    case "year-in-code":
    default: {
      ctx.fillStyle = theme.ink;
      ctx.font = `900 ${Math.round(isPortrait ? u * 7.6 : isWide ? u * 6.2 : u * 6.8)}px ${displayFont}`;
      ctx.fillText(heading, pad, cardTop + u * 6.8, innerW);

      ctx.fillStyle = theme.muted;
      ctx.font = `500 ${Math.round(u * 2.35)}px ${bodyFont}`;
      ctx.fillText(subtitle, pad, cardTop + u * 11.2, innerW);

      const blocks: [string, string, string][] = [];
      if (showCommits) blocks.push(["TOTAL COMMITS", g.totalCommits.toLocaleString(), accent]);
      if (showActiveDays) blocks.push(["ACTIVE DAYS", g.activeDays.toLocaleString(), theme.ink]);
      if (showStreak) blocks.push(["LONGEST STREAK", `${a.longestStreak.length} days`, theme.ink]);
      if (showRepo) blocks.push(["TOP REPOSITORY", topRepoName, theme.ink]);
      else if (showLanguages) blocks.push(["TOP LANGUAGE", topLang, theme.ink]);

      const cols = isWide && blocks.length >= 4 ? 4 : 2;
      const rows = Math.ceil(blocks.length / cols);
      const gridY = cardTop + u * 16;
      const bw = (innerW - u * 2.4 * (cols - 1)) / cols;
      const bh = isPortrait ? contentH * 0.16 : isWide ? contentH * 0.34 : contentH * 0.25;

      blocks.forEach(([label, val, col], i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        drawStatBlock(pad + c * (bw + u * 2.4), gridY + r * (bh + u * 2.2), bw, bh, label, val, col);
      });

      const afterGrid = gridY + rows * (bh + u * 2.2) + u * 3.5;
      if (showLanguages && opts.report.analytics.languages.length > 0 && afterGrid < h - pad - u * 8) {
        const langs = opts.report.analytics.languages.slice(0, 5);
        ctx.fillStyle = theme.muted;
        ctx.font = `700 ${Math.round(u * 1.65)}px ${bodyFont}`;
        ctx.fillText("LANGUAGES", pad, afterGrid);
        let sx = pad;
        const total = langs.reduce((acc, l) => acc + l.percentage, 0) || 1;
        const barH = Math.max(12, u * 1.9);
        langs.forEach((l) => {
          const sw = (l.percentage / total) * innerW;
          ctx.fillStyle = l.color || accent;
          ctx.fillRect(sx, afterGrid + u * 1.3, Math.max(3, sw - 3), barH);
          sx += sw;
        });
        ctx.fillStyle = theme.muted;
        ctx.font = `600 ${Math.round(u * 1.65)}px ${bodyFont}`;
        ctx.fillText(
          langs.map((l) => `${l.language} ${l.percentage.toFixed(0)}%`).join("   ·   "),
          pad,
          afterGrid + u * 1.3 + barH + u * 2.6,
          innerW
        );
      }
      break;
    }
  }

  // Subtle footer branding (crisp & readable)
  if (!opts.hideBranding) {
    ctx.fillStyle = theme.faint;
    ctx.font = `700 ${Math.round(u * 2.05)}px ${bodyFont}`;
    ctx.fillText("GIT WRAPPED • Your year in code", pad, h - pad * 0.52);
    if (opts.showWatermark) {
      ctx.textAlign = "right";
      ctx.fillText("Git Wrapped", w - pad, h - pad * 0.52);
      ctx.textAlign = "left";
    }
  }

  return canvas;
}
