import type { WrappedReport } from "../types/models";

export type SummaryCompositionId =
  | "comprehensive-poster"
  | "editorial-overview"
  | "dark-technical"
  | "compact-social";

export const SUMMARY_COMPOSITIONS: {
  id: SummaryCompositionId;
  name: string;
  desc: string;
  width: number;
  height: number;
}[] = [
  {
    id: "comprehensive-poster",
    name: "Comprehensive Poster",
    desc: "Full infographic: KPIs, heatmap, monthly bars, top 5 repos, languages & timeline",
    width: 1240,
    height: 1754,
  },
  {
    id: "editorial-overview",
    name: "Editorial Overview",
    desc: "Two-column Swiss magazine sheet with serif numerals & clean rules",
    width: 1400,
    height: 1600,
  },
  {
    id: "dark-technical",
    name: "Dark Technical Summary",
    desc: "Charcoal specification plate with contribution matrix & data provenance",
    width: 1600,
    height: 1000,
  },
  {
    id: "compact-social",
    name: "Compact Social Summary",
    desc: "Information-rich 4:5 share card built for mobile feeds",
    width: 1080,
    height: 1350,
  },
];

export interface SummaryPosterOptions {
  report: WrappedReport;
  composition: SummaryCompositionId;
  mode: "dark" | "light";
  accent: string;
  displayName?: string;
  hideRepoNames: boolean;
  showBranding: boolean;
  scale?: number;
}

export function renderSummaryPoster(opts: SummaryPosterOptions): HTMLCanvasElement {
  const meta =
    SUMMARY_COMPOSITIONS.find((c) => c.id === opts.composition) ??
    SUMMARY_COMPOSITIONS[0];
  const scale = Math.min(3, Math.max(1, opts.scale ?? 1));
  const w = meta.width;
  const h = meta.height;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  const isTech = opts.composition === "dark-technical";
  const isLight = isTech ? false : opts.mode === "light";
  const bg = isTech ? "#0d1117" : isLight ? "#f7f5f0" : "#0b0c10";
  const surface = isTech ? "#161b22" : isLight ? "#ffffff" : "#12141b";
  const ink = isLight ? "#141413" : "#f3f4f6";
  const muted = isLight ? "#57534e" : "#9ca3af";
  const rule = isLight ? "rgba(20,20,19,0.14)" : "rgba(255,255,255,0.12)";
  const accent = opts.accent || (isTech ? "#3fb950" : isLight ? "#b45309" : "#3fb950");

  const sans = "Inter, 'Segoe UI', system-ui, sans-serif";
  const serif = "Georgia, 'Times New Roman', serif";
  const mono = "'JetBrains Mono', 'Cascadia Code', Consolas, monospace";

  // Subtle atmospheric texture & corner brackets for high-craft editorial feel
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (!isLight) {
    const glow = ctx.createRadialGradient(w * 0.85, h * 0.08, 10, w * 0.85, h * 0.08, w * 0.65);
    glow.addColorStop(0, "rgba(63,185,80,0.16)");
    glow.addColorStop(0.5, "rgba(56,139,253,0.06)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255,255,255,0.035)";
    for (let dx = 36; dx < w; dx += 42) {
      for (let dy = 36; dy < h; dy += 42) {
        ctx.fillRect(dx, dy, 2, 2);
      }
    }
  }

  const pad = Math.round(Math.min(w, h) * 0.055);
  const innerW = w - pad * 2;
  const g = opts.report.analytics.general;
  const a = opts.report.analytics.activity;
  const repos = opts.report.analytics.repositories.slice(0, 5);
  const langs = opts.report.analytics.languages.slice(0, 5);
  const isRemote = opts.report.timezoneLabel.includes("GitHub API");
  const headerName = opts.displayName?.trim() || `${opts.report.year} Annual Review`;

  const drawRule = (x: number, y: number, rw: number) => {
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rw, y);
    ctx.stroke();
  };

  const drawMiniHeatmap = (x: number, y: number, mw: number, mh: number) => {
    if (a.daily.length === 0) return;
    const cols = 53;
    const rows = 7;
    const gap = 3;
    const cell = Math.min((mw - gap * (cols - 1)) / cols, (mh - 26 - gap * (rows - 1)) / rows);
    const gh = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];
    const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.textAlign = "center";
    months.forEach((m, i) => ctx.fillText(m, x + ((i + 0.5) / 12) * mw, y + 12));
    ctx.textAlign = "left";

    const gy = y + 20;
    a.daily.forEach((d, idx) => {
      const c = Math.floor(idx / 7);
      const r = idx % 7;
      ctx.fillStyle = isTech ? gh[d.level] : d.level === 0 ? rule : accent;
      ctx.globalAlpha = isTech ? 1 : d.level === 0 ? 0.45 : [0.22, 0.4, 0.64, 0.85, 1][d.level] ?? 0.5;
      ctx.beginPath();
      ctx.roundRect(x + c * (cell + gap), gy + r * (cell + gap), cell, cell, 2.5);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  const drawMonthlyBars = (x: number, y: number, bw: number, bh: number) => {
    const maxC = Math.max(1, ...a.monthly.map((m) => m.commits));
    const colW = bw / 12;
    const peakLabel = a.mostActiveMonth?.label;
    a.monthly.forEach((m, i) => {
      const barH = Math.max(4, (m.commits / maxC) * (bh - 52));
      const isPeak = m.label === peakLabel;
      ctx.fillStyle = isPeak ? accent : isLight ? "rgba(20,20,19,0.20)" : "rgba(255,255,255,0.22)";
      ctx.fillRect(x + i * colW + 5, y + bh - 30 - barH, colW - 10, barH);
      if (m.commits > 0) {
        ctx.fillStyle = isPeak ? ink : muted;
        ctx.font = `700 15px ${mono}`;
        ctx.textAlign = "center";
        ctx.fillText(`${m.commits}`, x + i * colW + colW / 2, y + bh - 36 - barH);
      }
      ctx.fillStyle = isPeak ? ink : muted;
      ctx.font = `700 16px ${mono}`;
      ctx.textAlign = "center";
      ctx.fillText(m.label.slice(0, 3), x + i * colW + colW / 2, y + bh - 6);
    });
    ctx.textAlign = "left";
  };

  const drawRepoList = (x: number, y: number, rw: number, rowH: number) => {
    repos.forEach((r, i) => {
      const label = opts.hideRepoNames ? `Repository ${i + 1}` : r.name;
      const ry = y + i * rowH;
      ctx.fillStyle = ink;
      ctx.font = `700 22px ${sans}`;
      ctx.fillText(`${i + 1}.  ${label}`, x, ry + 22, rw * 0.60);
      ctx.fillStyle = muted;
      ctx.font = `600 18px ${mono}`;
      ctx.textAlign = "right";
      ctx.fillText(`${r.commits.toLocaleString()} (${r.percentage.toFixed(0)}%)`, x + rw, ry + 22);
      ctx.textAlign = "left";
      ctx.fillStyle = rule;
      ctx.fillRect(x, ry + 32, rw, 7);
      ctx.fillStyle = accent;
      ctx.fillRect(x, ry + 32, Math.max(6, (r.percentage / 100) * rw), 7);
    });
  };

  const drawLangList = (x: number, y: number, lw: number, rowH: number) => {
    langs.forEach((l, i) => {
      const ly = y + i * rowH;
      ctx.fillStyle = ink;
      ctx.font = `700 22px ${sans}`;
      ctx.fillText(l.language, x, ly + 22);
      ctx.fillStyle = muted;
      ctx.font = `600 18px ${mono}`;
      ctx.textAlign = "right";
      ctx.fillText(`${l.percentage.toFixed(1)}%`, x + lw, ly + 22);
      ctx.textAlign = "left";
      ctx.fillStyle = rule;
      ctx.fillRect(x, ly + 32, lw, 7);
      ctx.fillStyle = l.color || accent;
      ctx.fillRect(x, ly + 32, Math.max(6, (l.percentage / 100) * lw), 7);
    });
  };

  // --- Shared Header (Crisp & Bold) ---
  ctx.fillStyle = accent;
  ctx.font = `800 20px ${mono}`;
  ctx.fillText(`GIT WRAPPED  ·  ${opts.report.year}`, pad, pad + 22);
  ctx.fillStyle = muted;
  ctx.textAlign = "right";
  ctx.font = `600 17px ${mono}`;
  ctx.fillText(
    `${isRemote ? "SOURCE: GITHUB API" : "SOURCE: LOCAL GIT"}  ·  ${opts.report.timezoneLabel}`,
    w - pad,
    pad + 22
  );
  ctx.textAlign = "left";

  ctx.fillStyle = ink;
  ctx.font = `900 ${opts.composition === "editorial-overview" ? 74 : 66}px ${
    opts.composition === "editorial-overview" ? serif : sans
  }`;
  ctx.fillText(headerName, pad, pad + 96, innerW);

  drawRule(pad, pad + 118, innerW);

  if (opts.composition === "dark-technical") {
    // Wide 1600×1000 specification plate
    const kpiW = innerW / 4;
    const kpis: [string, string][] = [
      ["UNIQUE COMMITS", g.totalCommits.toLocaleString()],
      ["ACTIVE DAYS", `${g.activeDays} / 365`],
      ["REPOSITORIES", `${g.totalRepositories}`],
      ["LONGEST STREAK", `${a.longestStreak.length} days`],
    ];
    kpis.forEach(([label, val], i) => {
      const kx = pad + i * kpiW;
      ctx.fillStyle = muted;
      ctx.font = `700 13px ${mono}`;
      ctx.fillText(label, kx, pad + 144);
      ctx.fillStyle = i === 0 ? accent : ink;
      ctx.font = `800 44px ${sans}`;
      ctx.fillText(val, kx, pad + 196);
    });
    drawRule(pad, pad + 220, innerW);

    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText("ANNUAL CONTRIBUTION MATRIX", pad, pad + 258);
    drawMiniHeatmap(pad, pad + 274, innerW, 185);

    const colW = (innerW - 56) / 2;
    const listY = pad + 510;
    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText("TOP REPOSITORIES", pad, listY - 16);
    drawRepoList(pad, listY, colW, 56);

    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText("LANGUAGE DISTRIBUTION (EST.)", pad + colW + 56, listY - 16);
    drawLangList(pad + colW + 56, listY, colW, 56);
  } else if (opts.composition === "compact-social") {
    // Tight 1080×1350 social summary
    const kpis: [string, string][] = [
      ["COMMITS", g.totalCommits.toLocaleString()],
      ["ACTIVE DAYS", `${g.activeDays}`],
      ["STREAK", `${a.longestStreak.length}d`],
      ["REPOS", `${g.totalRepositories}`],
    ];
    const bw = (innerW - 20) / 2;
    kpis.forEach(([label, val], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = pad + col * (bw + 20);
      const by = pad + 132 + row * 124;
      ctx.fillStyle = surface;
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 108, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.font = `700 13px ${mono}`;
      ctx.fillText(label, bx + 22, by + 34);
      ctx.fillStyle = i === 0 ? accent : ink;
      ctx.font = `800 44px ${sans}`;
      ctx.fillText(val, bx + 22, by + 84);
    });

    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText("MONTHLY ACTIVITY", pad, pad + 420);
    drawMonthlyBars(pad, pad + 438, innerW, 180);

    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText("TOP REPOSITORIES", pad, pad + 668);
    drawRepoList(pad, pad + 686, innerW, 52);

    ctx.fillStyle = muted;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText("TOP LANGUAGES", pad, pad + 980);
    drawLangList(pad, pad + 998, innerW, 44);
  } else {
    // Comprehensive Poster (1240×1754) & Editorial Overview (1400×1600)
    const kpiW = innerW / 4;
    const kpis: [string, string][] = [
      ["TOTAL COMMITS", g.totalCommits.toLocaleString()],
      ["ACTIVE DAYS", `${g.activeDays}`],
      ["UNIQUE REPOS", `${g.totalRepositories}`],
      ["LONGEST STREAK", `${a.longestStreak.length} days`],
    ];
    kpis.forEach(([label, val], i) => {
      const kx = pad + i * kpiW;
      ctx.fillStyle = muted;
      ctx.font = `700 17px ${mono}`;
      ctx.fillText(label, kx, pad + 162);
      ctx.fillStyle = i === 0 ? accent : ink;
      ctx.font = `900 58px ${opts.composition === "editorial-overview" ? serif : sans}`;
      ctx.fillText(val, kx, pad + 224);
    });

    drawRule(pad, pad + 248, innerW);

    // Activity Insights strip
    const insights = [
      `Best month: ${a.mostActiveMonth?.label ?? "—"}`,
      `Top weekday: ${a.mostActiveWeekday?.label ?? "—"}`,
      `Peak hour: ${a.mostActiveHour?.label ?? "—"}`,
      `Avg/day: ${g.averageCommitsPerActiveDay.toFixed(1)}`,
    ];
    ctx.fillStyle = ink;
    ctx.font = `600 20px ${sans}`;
    ctx.fillText(insights.join("    ·    "), pad, pad + 292, innerW);

    // Heatmap
    ctx.fillStyle = muted;
    ctx.font = `700 16px ${mono}`;
    ctx.fillText("ANNUAL CONTRIBUTION HEATMAP", pad, pad + 340);
    drawMiniHeatmap(pad, pad + 358, innerW, 180);

    // Monthly comparison
    ctx.fillStyle = muted;
    ctx.font = `700 16px ${mono}`;
    ctx.fillText("MONTHLY COMMIT ACTIVITY", pad, pad + 576);
    drawMonthlyBars(pad, pad + 596, innerW, 200);

    drawRule(pad, pad + 826, innerW);

    // Two-column repos & languages
    const colW = (innerW - 56) / 2;
    const midY = pad + 886;
    ctx.fillStyle = muted;
    ctx.font = `700 16px ${mono}`;
    ctx.fillText("TOP 5 REPOSITORIES", pad, midY - 18);
    drawRepoList(pad, midY, colW, 64);

    ctx.fillStyle = muted;
    ctx.font = `700 16px ${mono}`;
    ctx.fillText("TOP 5 LANGUAGES (EST.)", pad + colW + 56, midY - 18);
    drawLangList(pad + colW + 56, midY, colW, 64);

    drawRule(pad, midY + 346, innerW);

    // Development timeline & data quality
    const footY = midY + 392;
    ctx.fillStyle = muted;
    ctx.font = `700 16px ${mono}`;
    ctx.fillText("TIMELINE & DATA COVERAGE", pad, footY);
    ctx.fillStyle = ink;
    ctx.font = `600 20px ${sans}`;
    const firstDate = opts.report.analytics.firstCommit?.date ?? "—";
    const lastDate = opts.report.analytics.lastCommit?.date ?? "—";
    ctx.fillText(
      `${firstDate} → ${lastDate}   ·   ${g.totalRepositories} repo(s)   ·   ${g.duplicateCommitsSkipped} dup SHA(s) removed`,
      pad,
      footY + 36,
      innerW
    );
    // Persona banner + Unlocked Achievements count
    const unlockedCount = opts.report.achievements.filter((x) => x.unlocked).length;
    ctx.fillStyle = surface;
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(pad, footY + 94, innerW, 86, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = `800 14px ${mono}`;
    ctx.fillText("DEVELOPER PROFILE", pad + 26, footY + 124);
    ctx.fillStyle = ink;
    ctx.font = `800 26px ${sans}`;
    ctx.fillText(opts.report.developerPersona, pad + 26, footY + 158, innerW * 0.62);
    ctx.textAlign = "right";
    ctx.fillStyle = muted;
    ctx.font = `700 18px ${mono}`;
    ctx.fillText(`${unlockedCount} ACHIEVEMENTS UNLOCKED`, w - pad - 26, footY + 146);
    ctx.textAlign = "left";
  }

  // Optional clean Git Wrapped footer ONLY
  if (opts.showBranding) {
    drawRule(pad, h - pad - 24, innerW);
    ctx.fillStyle = muted;
    ctx.font = `600 14px ${mono}`;
    ctx.fillText("Git Wrapped — Annual Developer Review", pad, h - pad + 4);
    ctx.textAlign = "right";
    ctx.fillText(`${opts.report.year}`, w - pad, h - pad + 4);
  }

  return canvas;
}
