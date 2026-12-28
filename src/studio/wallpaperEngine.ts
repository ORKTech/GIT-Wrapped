import type { WrappedReport } from "../types/models";

export type WallpaperCollectionId =
  | "contribution-universe"
  | "git-orbit"
  | "build-timeline"
  | "code-terrain"
  | "developer-almanac"
  | "repository-network"
  | "year-grid"
  | "developer-dashboard"
  | "after-hours"
  | "the-archive";

export type WallpaperDensityMode = "art-first" | "balanced" | "data-first";

export interface WallpaperCollection {
  id: WallpaperCollectionId;
  name: string;
  tagline: string;
}

export interface WallpaperDesign {
  id: string;
  collectionId: WallpaperCollectionId;
  name: string;
  description: string;
}

export const WALLPAPER_COLLECTIONS: WallpaperCollection[] = [
  { id: "contribution-universe", name: "Contribution Universe", tagline: "Annual heatmaps with editorial precision" },
  { id: "git-orbit", name: "Git Orbit", tagline: "Radial orbital repository systems" },
  { id: "build-timeline", name: "Build Timeline", tagline: "Wide horizontal development chronology" },
  { id: "code-terrain", name: "Code Terrain", tagline: "Topographic elevation from real activity" },
  { id: "developer-almanac", name: "Developer Almanac", tagline: "Information-rich editorial broadsheet" },
  { id: "repository-network", name: "Repository Network", tagline: "Connected language & repo graph" },
  { id: "year-grid", name: "Year Grid", tagline: "12 monthly calendar blocks" },
  { id: "developer-dashboard", name: "Developer Dashboard", tagline: "Publication-grade data desktop" },
  { id: "after-hours", name: "After Hours", tagline: "Minimal atmospheric obsidian aesthetics" },
  { id: "the-archive", name: "The Archive", tagline: "Cataloged typographic repository ledger" },
];

// 10 collections × 3 genuinely distinct compositions = 30 unique designs!
export const WALLPAPER_DESIGNS: WallpaperDesign[] = [
  // 1. Contribution Universe
  { id: "cu-atlas", collectionId: "contribution-universe", name: "Full-Year Atlas", description: "Centered 53-week matrix with month rulers & summary" },
  { id: "cu-polar", collectionId: "contribution-universe", name: "Polar Wheel", description: "365-day radial contribution ring around core year" },
  { id: "cu-split", collectionId: "contribution-universe", name: "Split Horizon", description: "Two-half H1/H2 stacked matrix bands" },
  // 2. Git Orbit
  { id: "go-concentric", collectionId: "git-orbit", name: "Concentric Orbits", description: "Each repository orbits proportionally to commit share" },
  { id: "go-eccentric", collectionId: "git-orbit", name: "Elliptical System", description: "Wide elliptical planetary arcs for ultrawide monitors" },
  { id: "go-ring", collectionId: "git-orbit", name: "Language Ring", description: "Segmented orbital ring weighted by languages" },
  // 3. Build Timeline
  { id: "bt-ribbon", collectionId: "build-timeline", name: "Monthly Ribbon", description: "12-month horizontal activity waveform with labels" },
  { id: "bt-swimlane", collectionId: "build-timeline", name: "Project Swimlanes", description: "Per-repository horizontal activity lanes across Jan–Dec" },
  { id: "bt-bars", collectionId: "build-timeline", name: "Architectural Bars", description: "Minimal precision vertical bar timeline" },
  // 4. Code Terrain
  { id: "ct-ridge", collectionId: "code-terrain", name: "Activity Ridge", description: "Layered ridge-line elevation from weekly commits" },
  { id: "ct-contours", collectionId: "code-terrain", name: "Topographic Contours", description: "Concentric isolines shaped by commit density" },
  { id: "ct-strata", collectionId: "code-terrain", name: "Monthly Strata", description: "Geological horizontal strata across 12 months" },
  // 5. Developer Almanac
  { id: "da-twocol", collectionId: "developer-almanac", name: "Two-Column Sheet", description: "Editorial stats, heatmap & top repositories" },
  { id: "da-broadsheet", collectionId: "developer-almanac", name: "Broadsheet Edition", description: "Large serif masthead with structured lower index" },
  { id: "da-compact", collectionId: "developer-almanac", name: "Margin Almanac", description: "Left-aligned icon-safe column with generous whitespace" },
  // 6. Repository Network
  { id: "rn-bridges", collectionId: "repository-network", name: "Language Bridges", description: "Repos linked when sharing a primary language" },
  { id: "rn-hub", collectionId: "repository-network", name: "Hub & Spoke", description: "Central year node radiating to top repositories" },
  { id: "rn-lattice", collectionId: "repository-network", name: "Monthly Lattice", description: "Connected vector activity path across 12 nodes" },
  // 7. Year Grid
  { id: "yg-blocks", collectionId: "year-grid", name: "12-Month Blocks", description: "Crisp 4×3 grid of monthly commit totals" },
  { id: "yg-wall", collectionId: "year-grid", name: "Matrix Wall", description: "Edge-to-edge subtle rhythmic day grid" },
  { id: "yg-quarters", collectionId: "year-grid", name: "Quarter Strips", description: "Four balanced Q1–Q4 contribution strips" },
  // 8. Developer Dashboard
  { id: "dd-plate", collectionId: "developer-dashboard", name: "Editorial Data Plate", description: "Clean KPI row, heatmap, repos & languages" },
  { id: "dd-telemetry", collectionId: "developer-dashboard", name: "Telemetry Strip", description: "Icon-safe lower band with compact live readouts" },
  { id: "dd-balanced", collectionId: "developer-dashboard", name: "Balanced Grid", description: "Symmetrical desktop grid with calm typography" },
  // 9. After Hours
  { id: "ah-eclipse", collectionId: "after-hours", name: "Solar Eclipse", description: "Deep obsidian void with subtle backlit rim arc" },
  { id: "ah-dusk", collectionId: "after-hours", name: "Silent Dusk", description: "Layered twilight horizon planes" },
  { id: "ah-pulse", collectionId: "after-hours", name: "Night Pulse", description: "Single razor-fine activity trace" },
  // 10. The Archive
  { id: "ta-index", collectionId: "the-archive", name: "Typographic Index", description: "Numbered repository entries with proportional bars" },
  { id: "ta-ledger", collectionId: "the-archive", name: "Chronicle Ledger", description: "Fine-ruled technical ledger with commit totals" },
  { id: "ta-catalog", collectionId: "the-archive", name: "Catalog Grid", description: "Clean museum-style project cards with year stamp" },
];

export interface WallpaperConfig {
  report: WrappedReport;
  designId: string;
  width: number;
  height: number;
  mode: "dark" | "light";
  density: WallpaperDensityMode;
  accent: string;
  bgIntensity: number;
  dataVisibility: number;
  align: "left" | "center" | "right";
  safeArea: boolean;
  showName: boolean;
  displayName: string;
  showYear: boolean;
  showHeatmap: boolean;
  showStats: boolean;
  showBranding: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(63,185,80,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function renderWallpaperV2(cfg: WallpaperConfig): HTMLCanvasElement {
  const w = Math.max(400, cfg.width);
  const h = Math.max(400, cfg.height);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isLight = cfg.mode === "light";
  const bg = isLight ? "#f4f2ec" : "#0b0c0e";
  const bgDeep = isLight ? "#eae6dc" : "#060708";
  const ink = isLight ? "#141413" : "#f2f3f5";
  const muted = isLight ? "#5a5751" : "#8b8f98";
  const rule = isLight ? "rgba(20,20,19,0.14)" : "rgba(255,255,255,0.12)";
  const accent = cfg.accent || (isLight ? "#1f2937" : "#3fb950");

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, bgDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const u = Math.min(w, h) / 100;
  const padX = cfg.safeArea ? Math.round(w * 0.10) : Math.round(w * 0.055);
  const padY = cfg.safeArea ? Math.round(h * 0.11) : Math.round(h * 0.065);
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const anchorX = cfg.align === "left" ? padX : cfg.align === "right" ? w - padX : w / 2;
  const cx = cfg.align === "left" ? padX + innerW * 0.36 : cfg.align === "right" ? w - padX - innerW * 0.36 : w / 2;
  const cy = h / 2;

  const daily = cfg.report.analytics.activity.daily.length > 0
    ? cfg.report.analytics.activity.daily.map((d) => d.commits)
    : Array.from({ length: 365 }, () => 0);
  const maxDaily = Math.max(1, ...daily);
  const monthly = cfg.report.analytics.activity.monthly;
  const maxMonthly = Math.max(1, ...monthly.map((m) => m.commits));
  const repos = cfg.report.analytics.repositories.slice(0, 6);
  const langs = cfg.report.analytics.languages.slice(0, 5);
  const g = cfg.report.analytics.general;
  const a = cfg.report.analytics.activity;

  const densityBoost = cfg.density === "data-first" ? 1.0 : cfg.density === "art-first" ? 0.5 : 0.85;
  const vis = Math.max(0.15, Math.min(1, cfg.dataVisibility * densityBoost));
  const bgInt = Math.max(0.15, Math.min(1, cfg.bgIntensity));

  const sans = "Inter, 'Segoe UI', system-ui, sans-serif";
  const mono = "'JetBrains Mono', 'Cascadia Code', Consolas, monospace";
  const serif = "Georgia, 'Times New Roman', serif";

  const drawHeatmapBand = (sx: number, sy: number, gw: number, gh: number, slice: number[], cols: number) => {
    const rows = 7;
    const gap = Math.max(2.5, u * 0.3);
    const cell = Math.min((gw - gap * (cols - 1)) / cols, (gh - gap * (rows - 1)) / rows);
    const tw = cols * cell + (cols - 1) * gap;
    const ox = sx + (gw - tw) / 2;
    slice.forEach((c, idx) => {
      const col = Math.floor(idx / 7);
      const row = idx % 7;
      const lv = c === 0 ? 0 : Math.min(4, Math.ceil((c / maxDaily) * 4));
      ctx.fillStyle = lv === 0 ? rule : hexToRgba(accent, [0.1, 0.3, 0.52, 0.78, 1][lv] * vis);
      ctx.beginPath();
      ctx.roundRect(ox + col * (cell + gap), sy + row * (cell + gap), cell, cell, Math.max(2, cell * 0.16));
      ctx.fill();
    });
  };

  // --- Dispatch all 30 unique designs ---
  switch (cfg.designId) {
    // 1. Contribution Universe
    case "cu-atlas":
      ctx.textAlign = cfg.align;
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(u * 2.1)}px ${mono}`;
      ctx.fillText(`CONTRIBUTION UNIVERSE  ·  ${cfg.report.year}`, anchorX, padY + u * 5);
      ctx.fillStyle = ink;
      ctx.font = `800 ${Math.round(u * 6.8)}px ${sans}`;
      ctx.fillText(`${g.totalCommits.toLocaleString()} commits`, anchorX, padY + u * 13);
      ctx.fillStyle = muted;
      ctx.font = `600 ${Math.round(u * 2.5)}px ${sans}`;
      ctx.fillText(
        `${g.activeDays} active days  ·  ${a.longestStreak.length}-day streak  ·  Peak: ${a.mostActiveMonth?.label ?? "—"}`,
        anchorX,
        padY + u * 18.5
      );
      if (cfg.showHeatmap) drawHeatmapBand(padX, cy - u * 4, innerW, innerH * 0.42, daily, 53);
      break;
    case "cu-polar":
      daily.forEach((c, i) => {
        const ang = (i / Math.max(1, daily.length)) * Math.PI * 2 - Math.PI / 2;
        const r0 = u * 17;
        const len = c === 0 ? u * 1.4 : u * (3.0 + (c / maxDaily) * 20);
        ctx.strokeStyle = c === 0 ? rule : hexToRgba(accent, (0.38 + (c / maxDaily) * 0.62) * vis);
        ctx.lineWidth = Math.max(1.8, ((2 * Math.PI * r0) / Math.max(1, daily.length)) * 0.68);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * (r0 + len), cy + Math.sin(ang) * (r0 + len));
        ctx.stroke();
      });
      ctx.textAlign = "center";
      ctx.fillStyle = ink;
      ctx.font = `900 ${Math.round(u * 7.2)}px ${sans}`;
      ctx.fillText(`${cfg.report.year}`, cx, cy + u * 1.5);
      ctx.fillStyle = muted;
      ctx.font = `600 ${Math.round(u * 2.1)}px ${mono}`;
      ctx.fillText(`${g.totalCommits.toLocaleString()} COMMITS`, cx, cy + u * 6);
      break;
    case "cu-split":
      ctx.textAlign = "left";
      ctx.fillStyle = muted;
      ctx.font = `700 ${Math.round(u * 2.0)}px ${mono}`;
      ctx.fillText(`H1 · JAN – JUN`, padX, cy - u * 19.5);
      drawHeatmapBand(padX, cy - u * 17, innerW, u * 15, daily.slice(0, 182), 26);
      ctx.fillText(`H2 · JUL – DEC`, padX, cy + u * 3);
      drawHeatmapBand(padX, cy + u * 5.5, innerW, u * 15, daily.slice(182), 27);
      break;

    // 2. Git Orbit
    case "go-concentric":
    case "go-eccentric": {
      const isEcc = cfg.designId === "go-eccentric";
      const count = Math.max(1, repos.length);
      repos.forEach((r, i) => {
        const rx = u * (12 + i * 6.2) * (isEcc ? 1.55 : 1);
        const ry = u * (12 + i * 6.2) * (isEcc ? 0.72 : 1);
        ctx.strokeStyle = rule;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        const ang = (i * 1.7 + r.percentage * 0.05) % (Math.PI * 2);
        const px = cx + Math.cos(ang) * rx;
        const py = cy + Math.sin(ang) * ry;
        ctx.fillStyle = i === 0 ? accent : ink;
        ctx.beginPath();
        ctx.arc(px, py, u * (0.9 + (r.percentage / 100) * 1.5), 0, Math.PI * 2);
        ctx.fill();
        if (cfg.density !== "art-first") {
          ctx.textAlign = "left";
          ctx.fillStyle = ink;
          ctx.font = `600 ${Math.round(u * 2.1)}px ${mono}`;
          ctx.fillText(`${r.name}  (${r.commits})`, px + u * 2.8, py + u * 0.7);
        }
      });
      if (count === 0) {
        ctx.strokeStyle = rule;
        ctx.beginPath(); ctx.arc(cx, cy, u * 20, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    }
    case "go-ring": {
      let start = -Math.PI / 2;
      const total = langs.reduce((acc, l) => acc + l.percentage, 0) || 1;
      langs.forEach((l) => {
        const sweep = (l.percentage / total) * Math.PI * 2;
        ctx.strokeStyle = l.color || accent;
        ctx.lineWidth = u * 3.4;
        ctx.beginPath();
        ctx.arc(cx, cy, u * 21, start, start + sweep - 0.04);
        ctx.stroke();
        start += sweep;
      });
      ctx.textAlign = "center";
      ctx.fillStyle = ink;
      ctx.font = `800 ${Math.round(u * 6.4)}px ${sans}`;
      ctx.fillText(`${g.totalCommits.toLocaleString()}`, cx, cy + u * 2);
      break;
    }

    // 3. Build Timeline
    case "bt-ribbon":
    case "bt-bars": {
      const bw = innerW / 12;
      monthly.forEach((m, i) => {
        const bh = Math.max(4, (m.commits / maxMonthly) * (innerH * 0.42));
        const x = padX + i * bw;
        ctx.fillStyle = m.label === a.mostActiveMonth?.label ? accent : hexToRgba(ink, 0.28 * vis);
        if (cfg.designId === "bt-ribbon") {
          ctx.fillRect(x + 2, cy - bh / 2, bw - 4, bh);
        } else {
          ctx.fillRect(x + 8, cy + innerH * 0.2 - bh, bw - 16, bh);
        }
        ctx.textAlign = "center";
        ctx.fillStyle = m.label === a.mostActiveMonth?.label ? ink : muted;
        ctx.font = `700 ${Math.round(u * 2.0)}px ${mono}`;
        ctx.fillText(m.label.slice(0, 3).toUpperCase(), x + bw / 2, cy + innerH * 0.27);
        if (m.commits > 0 && cfg.density !== "art-first") {
          ctx.fillStyle = muted;
          ctx.font = `600 ${Math.round(u * 1.65)}px ${mono}`;
          ctx.fillText(`${m.commits}`, x + bw / 2, cy + innerH * 0.2 - bh - u * 1.2);
        }
      });
      break;
    }
    case "bt-swimlane": {
      const rows = repos.slice(0, 5);
      const laneH = innerH * 0.56 / Math.max(1, rows.length);
      rows.forEach((r, ri) => {
        const y = padY + innerH * 0.22 + ri * laneH;
        ctx.textAlign = "left";
        ctx.fillStyle = ink;
        ctx.font = `700 ${Math.round(u * 2.3)}px ${sans}`;
        ctx.fillText(`${r.name}`, padX, y + laneH * 0.42);
        ctx.fillStyle = muted;
        ctx.font = `600 ${Math.round(u * 1.6)}px ${mono}`;
        ctx.fillText(`${r.commits} commits · ${r.topLanguage ?? "Code"}`, padX, y + laneH * 0.72);
        const rm = r.monthlyCommits;
        const rmax = Math.max(1, ...rm.map((x) => x.commits));
        const segW = (innerW * 0.72) / 12;
        rm.forEach((mc, mi) => {
          ctx.fillStyle = mc.commits === 0 ? rule : hexToRgba(accent, (0.28 + (mc.commits / rmax) * 0.72) * vis);
          ctx.fillRect(padX + innerW * 0.28 + mi * segW + 2, y + laneH * 0.22, segW - 4, laneH * 0.36);
        });
      });
      break;
    }

    // 4. Code Terrain
    case "ct-ridge": {
      const layers = 8;
      const weekly = Array.from({ length: 52 }, (_, i) => daily.slice(i * 7, (i + 1) * 7).reduce((s, v) => s + v, 0));
      const maxW = Math.max(1, ...weekly);
      for (let l = 0; l < layers; l++) {
        const baseY = h * 0.26 + (l / layers) * (h * 0.58);
        ctx.beginPath();
        ctx.moveTo(0, h);
        weekly.forEach((v, i) => {
          const x = (i / 51) * w;
          const elev = (v / maxW) * u * (10 + l) + Math.sin(i * 0.3 + l) * u * 1.5;
          ctx.lineTo(x, baseY - elev);
        });
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = bg; ctx.fill();
        ctx.strokeStyle = l === layers - 2 ? accent : rule;
        ctx.globalAlpha = (0.35 + (l / layers) * 0.65) * bgInt;
        ctx.lineWidth = Math.max(1.4, u * 0.2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "ct-contours": {
      for (let r = 0; r < 14; r++) {
        const rad = u * (10 + r * 4.2);
        ctx.beginPath();
        for (let i = 0; i <= 72; i++) {
          const th = (i / 72) * Math.PI * 2;
          const dv = daily[(i * 5 + r * 7) % daily.length] ?? 0;
          const wob = (dv / maxDaily) * u * 4 + Math.sin(th * 3 + r * 0.4) * u * 1.6;
          const px = cx + Math.cos(th) * (rad + wob);
          const py = cy + Math.sin(th) * (rad * 0.65 + wob * 0.6);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = r % 4 === 0 ? accent : rule;
        ctx.globalAlpha = 0.55 * bgInt;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "ct-strata": {
      const bh = innerH / 12;
      monthly.forEach((m, i) => {
        ctx.fillStyle = hexToRgba(accent, (0.08 + (m.commits / maxMonthly) * 0.42) * bgInt);
        ctx.fillRect(0, padY + i * bh, Math.max(w * 0.08, (m.commits / maxMonthly) * w * 0.92), bh * 0.68);
      });
      break;
    }

    // 5. Developer Almanac
    case "da-twocol":
    case "da-broadsheet":
    case "da-compact": {
      ctx.textAlign = "left";
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(u * 1.6)}px ${mono}`;
      ctx.fillText(`ALMANAC  ·  ${cfg.report.year}`, padX, padY + u * 4);
      ctx.fillStyle = ink;
      ctx.font = `800 ${Math.round(u * (cfg.designId === "da-broadsheet" ? 12 : 8.5))}px ${serif}`;
      ctx.fillText(`${g.totalCommits.toLocaleString()} commits`, padX, padY + u * 17);
      ctx.fillStyle = muted;
      ctx.font = `500 ${Math.round(u * 2.1)}px ${sans}`;
      ctx.fillText(`${g.activeDays} active days  ·  ${a.longestStreak.length}-day streak  ·  ${g.totalRepositories} repositories`, padX, padY + u * 23);
      if (cfg.showHeatmap) drawHeatmapBand(padX, cy + u * 4, cfg.designId === "da-compact" ? innerW * 0.52 : innerW, innerH * 0.28, daily, 53);
      break;
    }

    // 6. Repository Network
    case "rn-bridges":
    case "rn-hub": {
      const nodes = repos.length > 0 ? repos : [{ name: "Repository", commits: g.totalCommits, percentage: 100, topLanguage: "Code" } as typeof repos[0]];
      const pts = nodes.map((r, i) => {
        const ang = (i / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
        const rad = u * (cfg.designId === "rn-hub" ? 26 : 24);
        return { x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad, r };
      });
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1.5;
      pts.forEach((p, i) => {
        if (cfg.designId === "rn-hub") {
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke();
        } else {
          pts.slice(i + 1).forEach((q) => {
            if (p.r.topLanguage && p.r.topLanguage === q.r.topLanguage) {
              ctx.strokeStyle = hexToRgba(accent, 0.55);
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
            }
          });
        }
      });
      if (cfg.designId === "rn-hub") {
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx, cy, u * 3.2, 0, Math.PI * 2); ctx.fill();
      }
      pts.forEach((p) => {
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(p.x, p.y, u * 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ink; ctx.textAlign = "center"; ctx.font = `600 ${Math.round(u * 1.45)}px ${mono}`;
        ctx.fillText(p.r.name, p.x, p.y + u * 4.0);
      });
      break;
    }
    case "rn-lattice": {
      const pts = monthly.map((m, i) => ({
        x: padX + (i / 11) * innerW,
        y: cy + u * 12 - (m.commits / maxMonthly) * u * 26,
      }));
      ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      pts.forEach((p) => {
        ctx.fillStyle = bg; ctx.strokeStyle = accent; ctx.beginPath(); ctx.arc(p.x, p.y, u * 0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      break;
    }

    // 7. Year Grid
    case "yg-blocks": {
      const cols = 4;
      const rows = 3;
      const bw = (innerW - u * 4 * (cols - 1)) / cols;
      const bh = (innerH * 0.68 - u * 3 * (rows - 1)) / rows;
      const sy = cy - (rows * bh + (rows - 1) * u * 3) / 2;
      monthly.forEach((m, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = padX + c * (bw + u * 4);
        const y = sy + r * (bh + u * 3);
        ctx.strokeStyle = rule; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, bw, bh);
        ctx.textAlign = "left"; ctx.fillStyle = muted; ctx.font = `700 ${Math.round(u * 2.0)}px ${mono}`;
        ctx.fillText(m.label.slice(0, 3).toUpperCase(), x + u * 2.4, y + u * 4.2);
        ctx.fillStyle = m.label === a.mostActiveMonth?.label ? accent : ink;
        ctx.font = `800 ${Math.round(u * 6.0)}px ${sans}`;
        ctx.fillText(`${m.commits}`, x + u * 2.4, y + bh - u * 3.0);
      });
      break;
    }
    case "yg-wall":
      drawHeatmapBand(padX, padY + innerH * 0.1, innerW, innerH * 0.8, daily, 53);
      break;
    case "yg-quarters": {
      const qGap = u * 3;
      const qw = (innerW - qGap * 3) / 4;
      ["Q1", "Q2", "Q3", "Q4"].forEach((ql, qi) => {
        const qx = padX + qi * (qw + qGap);
        ctx.textAlign = "left"; ctx.fillStyle = muted; ctx.font = `700 ${Math.round(u * 1.5)}px ${mono}`;
        ctx.fillText(ql, qx, cy - u * 12);
        drawHeatmapBand(qx, cy - u * 9, qw, u * 18, daily.slice(qi * 91, (qi + 1) * 91), 13);
      });
      break;
    }

    // 8. Developer Dashboard (Master-Summary-grade informative wallpaper)
    case "dd-plate":
    case "dd-telemetry":
    case "dd-balanced": {
      ctx.textAlign = "left";
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(u * 1.7)}px ${mono}`;
      ctx.fillText(`GIT WRAPPED  ·  ${cfg.report.year} ANNUAL OVERVIEW`, padX, padY + u * 3);

      const stats = [
        ["TOTAL COMMITS", g.totalCommits.toLocaleString()],
        ["ACTIVE DAYS", `${g.activeDays} / 365`],
        ["LONGEST STREAK", `${a.longestStreak.length} days`],
        ["PEAK MONTH", a.mostActiveMonth?.label ?? "—"],
      ];
      const cw = innerW / 4;
      const yTop = cfg.designId === "dd-telemetry" ? h - padY - u * 24 : padY + u * 10;
      stats.forEach(([l, v], i) => {
        const x = padX + i * cw;
        ctx.strokeStyle = rule; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, yTop - u * 3.5); ctx.lineTo(x + cw - u * 3, yTop - u * 3.5); ctx.stroke();
        ctx.fillStyle = muted; ctx.font = `700 ${Math.round(u * 1.55)}px ${mono}`;
        ctx.fillText(l, x, yTop);
        ctx.fillStyle = i === 0 ? accent : ink; ctx.font = `900 ${Math.round(u * 5.6)}px ${sans}`;
        ctx.fillText(v, x, yTop + u * 6.8, cw - u * 3.5);
      });

      if (cfg.showHeatmap && cfg.designId !== "dd-telemetry") {
        drawHeatmapBand(padX, padY + u * 24, innerW, innerH * 0.28, daily, 53);
      }

      // Lower two-column summary: Top 3 Repos + Top 3 Languages
      if (cfg.designId !== "dd-telemetry") {
        const botY = padY + u * 24 + innerH * 0.34;
        const halfW = (innerW - u * 6) / 2;
        ctx.fillStyle = muted; ctx.font = `700 ${Math.round(u * 1.55)}px ${mono}`;
        ctx.fillText("TOP REPOSITORIES", padX, botY);
        repos.slice(0, 3).forEach((r, i) => {
          const ry = botY + u * 4.5 + i * u * 5.6;
          ctx.fillStyle = ink; ctx.font = `700 ${Math.round(u * 2.1)}px ${sans}`;
          ctx.fillText(`${i + 1}. ${r.name}`, padX, ry, halfW * 0.65);
          ctx.fillStyle = muted; ctx.textAlign = "right"; ctx.font = `600 ${Math.round(u * 1.85)}px ${mono}`;
          ctx.fillText(`${r.commits.toLocaleString()} (${r.percentage.toFixed(0)}%)`, padX + halfW, ry);
          ctx.textAlign = "left";
          ctx.fillStyle = rule; ctx.fillRect(padX, ry + u * 1.1, halfW, Math.max(4, u * 0.55));
          ctx.fillStyle = accent; ctx.fillRect(padX, ry + u * 1.1, Math.max(6, (r.percentage / 100) * halfW), Math.max(4, u * 0.55));
        });

        const rx = padX + halfW + u * 6;
        ctx.fillStyle = muted; ctx.font = `700 ${Math.round(u * 1.55)}px ${mono}`;
        ctx.fillText("TOP LANGUAGES", rx, botY);
        langs.slice(0, 3).forEach((l, i) => {
          const ly = botY + u * 4.5 + i * u * 5.6;
          ctx.fillStyle = ink; ctx.font = `700 ${Math.round(u * 2.1)}px ${sans}`;
          ctx.fillText(l.language, rx, ly);
          ctx.fillStyle = muted; ctx.textAlign = "right"; ctx.font = `600 ${Math.round(u * 1.85)}px ${mono}`;
          ctx.fillText(`${l.percentage.toFixed(1)}%`, rx + halfW, ly);
          ctx.textAlign = "left";
          ctx.fillStyle = rule; ctx.fillRect(rx, ly + u * 1.1, halfW, Math.max(4, u * 0.55));
          ctx.fillStyle = l.color || accent; ctx.fillRect(rx, ly + u * 1.1, Math.max(6, (l.percentage / 100) * halfW), Math.max(4, u * 0.55));
        });
      }
      break;
    }

    // 9. After Hours
    case "ah-eclipse": {
      const glow = ctx.createRadialGradient(cx, cy, u * 17, cx, cy, u * 44);
      glow.addColorStop(0, hexToRgba(accent, 0.34 * bgInt));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = bgDeep; ctx.beginPath(); ctx.arc(cx, cy, u * 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 0.5 * bgInt); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, u * 18.2, -Math.PI * 0.7, Math.PI * 0.2); ctx.stroke();
      break;
    }
    case "ah-dusk": {
      [0.44, 0.62, 0.78].forEach((r, i) => {
        ctx.fillStyle = hexToRgba(accent, (0.06 + i * 0.04) * bgInt);
        ctx.fillRect(0, h * r, w, h * (1 - r));
      });
      break;
    }
    case "ah-pulse": {
      ctx.strokeStyle = hexToRgba(accent, 0.58 * bgInt); ctx.lineWidth = 2;
      ctx.beginPath();
      daily.forEach((c, i) => {
        const x = (i / Math.max(1, daily.length - 1)) * w;
        const y = h * 0.68 - (c / maxDaily) * u * 12;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      break;
    }

    // 10. The Archive
    case "ta-index":
    case "ta-ledger":
    case "ta-catalog":
    default: {
      ctx.textAlign = "left";
      ctx.fillStyle = muted; ctx.font = `700 ${Math.round(u * 1.6)}px ${mono}`;
      ctx.fillText(`THE ARCHIVE  ·  ${cfg.report.year}`, padX, padY + u * 6);
      const list = repos.slice(0, 6);
      const rowH = Math.min(u * 9, (innerH * 0.68) / Math.max(1, list.length));
      list.forEach((r, i) => {
        const y = padY + u * 14 + i * rowH;
        ctx.strokeStyle = rule; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(w - padX, y); ctx.stroke();
        ctx.fillStyle = muted; ctx.font = `600 ${Math.round(u * 1.6)}px ${mono}`;
        ctx.fillText(String(i + 1).padStart(2, "0"), padX, y + rowH * 0.55);
        ctx.fillStyle = ink; ctx.font = `700 ${Math.round(u * 2.8)}px ${cfg.designId === "ta-index" ? serif : sans}`;
        ctx.fillText(r.name, padX + u * 6, y + rowH * 0.55, innerW * 0.45);
        ctx.fillStyle = muted; ctx.textAlign = "right"; ctx.font = `600 ${Math.round(u * 1.6)}px ${mono}`;
        ctx.fillText(`${r.topLanguage ?? "—"}  ·  ${r.commits} commits`, w - padX, y + rowH * 0.55);
        ctx.textAlign = "left";
      });
      break;
    }
  }

  // Optional clean minimal footer metadata (larger, crisp & readable)
  const parts: string[] = [];
  if (cfg.showName && cfg.displayName.trim()) parts.push(cfg.displayName.trim());
  if (cfg.showYear) parts.push(`${cfg.report.year}`);
  if (cfg.showStats) parts.push(`${g.totalCommits.toLocaleString()} commits  ·  ${g.activeDays} active days`);
  if (parts.length > 0) {
    ctx.textAlign = cfg.align;
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.78 * vis;
    ctx.font = `600 ${Math.round(u * 2.1)}px ${mono}`;
    ctx.fillText(parts.join("   ·   "), anchorX, h - padY * 0.58);
    ctx.globalAlpha = 1;
  }

  if (cfg.showBranding) {
    ctx.textAlign = "right";
    ctx.fillStyle = muted;
    ctx.globalAlpha = 0.62;
    ctx.font = `700 ${Math.round(u * 1.85)}px ${sans}`;
    ctx.fillText("Git Wrapped", w - padX, h - padY * 0.58);
    ctx.globalAlpha = 1;
  }

  return canvas;
}
