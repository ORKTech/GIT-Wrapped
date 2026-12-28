import { useState } from "react";
import { Download, FileCode, FileJson, FileText, Image, X } from "lucide-react";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import type {
  ExportAspectRatio,
  ExportFormat,
  WrappedReport,
} from "../types/models";
import { formatBytes } from "../utils/format";
import { Button, Toggle } from "./UI";

/**
 * Render a crisp PNG data URL via HTML5 Canvas for high-resolution PNG export.
 */
function renderCardCanvasPng(
  report: WrappedReport,
  aspectRatio: ExportAspectRatio,
  theme: "dark" | "light",
  privacy: {
    hideRepoNames: boolean;
    showBranding: boolean;
  }
): string {
  const dims: Record<ExportAspectRatio, [number, number]> = {
    landscape16x9: [1600, 900],
    square1x1: [1200, 1200],
    portrait9x16: [1080, 1920],
    documentA4: [1240, 1754],
  };
  const [w, h] = dims[aspectRatio];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const isLight = theme === "light";
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (isLight) {
    grad.addColorStop(0, "#f8fafc");
    grad.addColorStop(1, "#e0e7ff");
  } else {
    grad.addColorStop(0, "#09090f");
    grad.addColorStop(0.55, "#170e2e");
    grad.addColorStop(1, "#0d0f1f");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle accent orbs
  const orb1 = ctx.createRadialGradient(w * 0.82, h * 0.16, 10, w * 0.82, h * 0.16, w * 0.45);
  orb1.addColorStop(0, "rgba(139,92,246,0.34)");
  orb1.addColorStop(1, "rgba(139,92,246,0)");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, w, h);

  const orb2 = ctx.createRadialGradient(w * 0.18, h * 0.84, 10, w * 0.18, h * 0.84, w * 0.4);
  orb2.addColorStop(0, "rgba(236,72,153,0.28)");
  orb2.addColorStop(1, "rgba(236,72,153,0)");
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);

  const pad = Math.round(w * 0.065);
  const ink = isLight ? "#0f172a" : "#f8fafc";
  const muted = isLight ? "#475569" : "#94a3b8";
  const cardBg = isLight ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.06)";
  const stroke = isLight ? "rgba(15,23,42,0.1)" : "rgba(255,255,255,0.12)";

  // Header
  ctx.fillStyle = "#a78bfa";
  ctx.font = "800 28px Inter, Segoe UI, sans-serif";
  ctx.fillText(`${report.year} YEAR IN CODE`, pad, pad + 36);

  ctx.fillStyle = ink;
  ctx.font = "800 66px Inter, Segoe UI, sans-serif";
  ctx.fillText(report.developerPersona, pad, pad + 114);

  ctx.fillStyle = muted;
  ctx.font = "500 26px Inter, Segoe UI, sans-serif";
  ctx.fillText(report.developerPersonaDescription, pad, pad + 162);

  // Metric cards
  const cardW = (w - pad * 2 - 28) / 2;
  const cardH = 148;
  const startY = pad + 225;
  const g = report.analytics.general;
  const a = report.analytics.activity;
  const topRepo = privacy.hideRepoNames
    ? "Repository 1"
    : report.analytics.mostActiveRepository?.name ?? "—";

  const metrics = [
    ["TOTAL COMMITS", g.totalCommits.toLocaleString()],
    ["ACTIVE DAYS", g.activeDays.toLocaleString()],
    ["LONGEST STREAK", `${a.longestStreak.length} days`],
    ["TOP REPOSITORY", topRepo],
  ];

  metrics.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = pad + col * (cardW + 28);
    const y = startY + row * (cardH + 26);

    ctx.fillStyle = cardBg;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = "700 20px Inter, Segoe UI, sans-serif";
    ctx.fillText(label, x + 32, y + 48);

    ctx.fillStyle = ink;
    ctx.font = "800 44px Inter, Segoe UI, sans-serif";
    ctx.fillText(val, x + 32, y + 108);
  });

  // Language bars
  let ly = startY + cardH * 2 + 95;
  const langs = report.analytics.languages.slice(0, 4);
  if (langs.length > 0 && ly < h - 180) {
    ctx.fillStyle = muted;
    ctx.font = "700 20px Inter, Segoe UI, sans-serif";
    ctx.fillText("TOP LANGUAGES (ESTIMATED)", pad, ly);
    ly += 34;

    const barMaxW = w - pad * 2 - 280;
    for (const l of langs) {
      ctx.fillStyle = ink;
      ctx.font = "600 24px Inter, Segoe UI, sans-serif";
      ctx.fillText(l.language, pad, ly + 18);

      ctx.fillStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.1)";
      ctx.beginPath();
      ctx.roundRect(pad + 190, ly, barMaxW, 20, 10);
      ctx.fill();

      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.roundRect(
        pad + 190,
        ly,
        Math.max(16, (l.percentage / 100) * barMaxW),
        20,
        10
      );
      ctx.fill();

      ctx.fillStyle = muted;
      ctx.font = "600 22px Inter, Segoe UI, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${l.percentage.toFixed(1)}%`, w - pad, ly + 18);
      ctx.textAlign = "left";
      ly += 52;
    }
  }

  // Footer
  if (privacy.showBranding) {
    ctx.fillStyle = muted;
    ctx.font = "600 22px Inter, Segoe UI, sans-serif";
    ctx.fillText("Git Wrapped • Your year in code", pad, h - pad);
  }
  const unlocked = report.achievements.filter((x) => x.unlocked).length;
  ctx.fillStyle = muted;
  ctx.font = "600 22px Inter, Segoe UI, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${unlocked} achievements unlocked`, w - pad, h - pad);

  return canvas.toDataURL("image/png");
}

export function ExportDialog() {
  const { exportOpen, setExportOpen, activeReport, preferences, showNotice } =
    useApp();
  const [format, setFormat] = useState<ExportFormat>("png");
  const [aspectRatio, setAspectRatio] =
    useState<ExportAspectRatio>("landscape16x9");
  const [theme, setTheme] = useState<"dark" | "light">(
    preferences.theme === "light" ? "light" : "dark"
  );
  const [hideRepoNames, setHideRepoNames] = useState(
    preferences.hideRepoNamesOnExport
  );
  const [hideEmails, setHideEmails] = useState(preferences.hideEmailsOnExport);
  const [hideAuthors, setHideAuthors] = useState(
    preferences.hideAuthorsOnExport
  );
  const [hideFilePaths, setHideFilePaths] = useState(
    preferences.hideFilePathsOnExport
  );
  const [showBranding, setShowBranding] = useState(
    preferences.showBrandingOnExport
  );
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!exportOpen || !activeReport) return null;

  const formats: { id: ExportFormat; label: string; icon: React.ReactNode }[] = [
    { id: "png", label: "PNG Card", icon: <Image className="w-4 h-4" /> },
    { id: "svg", label: "SVG Vector", icon: <FileCode className="w-4 h-4" /> },
    { id: "pdf", label: "PDF Report", icon: <FileText className="w-4 h-4" /> },
    { id: "json", label: "JSON Data", icon: <FileJson className="w-4 h-4" /> },
  ];

  const handleExport = async () => {
    setErrMsg(null);
    setResultMsg(null);
    const defaultName = `git-wrapped-${activeReport.year}.${format}`;
    const savePath = await api.pickSavePath(defaultName, format);
    if (!savePath) return;

    setBusy(true);
    try {
      const cardDataUrl =
        format === "png"
          ? renderCardCanvasPng(activeReport, aspectRatio, theme, {
              hideRepoNames,
              showBranding,
            })
          : null;

      const res = await api.exportWrappedReport({
        reportId: activeReport.id,
        outputPath: savePath,
        format,
        scope: format === "pdf" || format === "json" ? "fullReport" : "summaryCard",
        aspectRatio,
        theme,
        privacy: {
          hideRepoNames,
          hideEmails,
          hideAuthors,
          hideFilePaths,
          showBranding,
        },
        cardDataUrl,
      });

      const msg = `Saved ${res.format.toUpperCase()} (${formatBytes(res.bytesWritten)})`;
      setResultMsg(msg);
      showNotice(msg);
    } catch (e) {
      setErrMsg(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-surface-elevated border border-line p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-ink">Export Report</h2>
            <p className="text-xs text-ink-muted">
              Git Wrapped {activeReport.year} — local export with privacy controls
            </p>
          </div>
          <button
            onClick={() => setExportOpen(false)}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <div className="text-xs font-medium text-ink-muted mb-2 uppercase tracking-wider">
              Format
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {formats.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFormat(f.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition ${
                    format === f.id
                      ? "border-violet-500 bg-violet-500/15 text-ink"
                      : "border-line bg-surface-subtle/40 text-ink-muted hover:text-ink"
                  }`}
                >
                  {f.icon}
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {(format === "png" || format === "svg") && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1.5">
                  Aspect Ratio
                </label>
                <select
                  value={aspectRatio}
                  onChange={(e) =>
                    setAspectRatio(e.target.value as ExportAspectRatio)
                  }
                  className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2 text-sm text-ink"
                >
                  <option value="landscape16x9">16:9 Landscape</option>
                  <option value="square1x1">1:1 Square</option>
                  <option value="portrait9x16">9:16 Story</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-ink-muted block mb-1.5">
                  Theme
                </label>
                <select
                  value={theme}
                  onChange={(e) =>
                    setTheme(e.target.value as "dark" | "light")
                  }
                  className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2 text-sm text-ink"
                >
                  <option value="dark">Dark Editorial</option>
                  <option value="light">Light Clean</option>
                </select>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-line bg-surface-subtle/30 px-4 py-2 divide-y divide-line">
            <Toggle
              checked={hideRepoNames}
              onChange={setHideRepoNames}
              label="Hide repository names"
              description="Replace repo names with Repository 1, Repository 2, etc."
            />
            <Toggle
              checked={hideEmails}
              onChange={setHideEmails}
              label="Hide email addresses"
              description="Strip author emails from exported data."
            />
            <Toggle
              checked={hideAuthors}
              onChange={setHideAuthors}
              label="Hide author identities"
              description="Anonymize contributor names."
            />
            <Toggle
              checked={hideFilePaths}
              onChange={setHideFilePaths}
              label="Hide file paths"
              description="Redact file and directory paths."
            />
            <Toggle
              checked={showBranding}
              onChange={setShowBranding}
              label="Include Git Wrapped branding"
            />
          </div>

          {errMsg && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
              {errMsg}
            </div>
          )}
          {resultMsg && (
            <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3">
              {resultMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setExportOpen(false)}>
              Close
            </Button>
            <Button variant="primary" onClick={handleExport} disabled={busy}>
              <Download className="w-4 h-4" />
              {busy ? "Exporting..." : "Save Export"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
