import { useEffect, useRef, useState } from "react";
import { BookOpen, Download, FileArchive, FileCode, FileText, LayoutGrid, Share2 } from "lucide-react";
import { Button, Card, EmptyState, Toggle } from "../components/UI";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import { renderShareCardToCanvas } from "../studio/renderCard";
import { renderShareCardToSvg } from "../studio/renderSvg";
import {
  SUMMARY_COMPOSITIONS,
  renderSummaryPoster,
  type SummaryCompositionId,
} from "../studio/summaryPoster";
import { downloadAllWrappedAsImages, downloadCompleteWrappedBundle } from "../studio/downloadWrapped";
import { SOCIAL_TEMPLATES, STUDIO_THEMES, type ShareCardId, type StudioThemeId } from "../studio/themes";
import { formatBytes } from "../utils/format";

type ProductCategory = "summary" | "portfolio" | "yearbook" | "social-story" | "developer-report";

const YEARBOOK_PAGES: { id: ShareCardId; label: string }[] = [
  { id: "year-in-code", label: "1. Cover — Your Year in Git" },
  { id: "yearly-stats", label: "2. Overview — Commits, Repos & Days" },
  { id: "heatmap", label: "3. Contribution Report" },
  { id: "consistency", label: "4. Consistency & Streaks" },
  { id: "peak-month", label: "5. Monthly Development Report" },
  { id: "repositories", label: "6. Repository Portfolio" },
  { id: "languages", label: "7. Language Report" },
  { id: "timeline", label: "8. Development Timeline" },
  { id: "personality", label: "9. Year-End Summary" },
];

const SOCIAL_STORY_SLIDES: { id: ShareCardId; label: string }[] = [
  { id: "year-in-code", label: "1. Cover" },
  { id: "yearly-stats", label: "2. Annual Overview" },
  { id: "heatmap", label: "3. Contribution Calendar" },
  { id: "consistency", label: "4. Consistency" },
  { id: "peak-month", label: "5. Productive Periods" },
  { id: "repositories", label: "6. Repository Portfolio" },
  { id: "languages", label: "7. Language Distribution" },
  { id: "monthly-comparison", label: "8. Monthly Timeline" },
  { id: "biggest-project", label: "9. Best Project" },
  { id: "achievements", label: "10. Closing Summary" },
];

export function ExportStudioPage() {
  const { activeReport, preferences, setPage, showNotice } = useApp();
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const [product, setProduct] = useState<ProductCategory>("summary");
  const [summaryComp, setSummaryComp] = useState<SummaryCompositionId>("comprehensive-poster");
  const [cardId, setCardId] = useState<ShareCardId>("year-in-code");
  const [templateId, setTemplateId] = useState("a4-report");
  const [themeId, setThemeId] = useState<StudioThemeId>("github-dark");
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [accent, setAccent] = useState("#3fb950");
  const [displayName, setDisplayName] = useState("");
  const [hideRepoNames, setHideRepoNames] = useState(preferences.hideRepoNamesOnExport);
  const [hideAuthors, setHideAuthors] = useState(preferences.hideAuthorsOnExport);
  const [showBranding, setShowBranding] = useState(true);
  const [repoFilter, setRepoFilter] = useState<"all" | "local" | "online">("all");
  const [busy, setBusy] = useState(false);

  const activeSequence = product === "social-story" ? SOCIAL_STORY_SLIDES : YEARBOOK_PAGES;
  const template = SOCIAL_TEMPLATES.find((t) => t.id === templateId) ?? SOCIAL_TEMPLATES[0];

  useEffect(() => {
    if (!activeReport || !previewRef.current || product === "portfolio") return;
    const rendered =
      product === "summary"
        ? renderSummaryPoster({
            report: activeReport,
            composition: summaryComp,
            mode,
            accent,
            displayName,
            hideRepoNames,
            showBranding,
            scale: 1,
          })
        : renderShareCardToCanvas({
            report: activeReport,
            cardId,
            themeId,
            width: template.width,
            height: template.height,
            scale: 1,
            accentOverride: accent,
            hideRepoNames,
            hideAuthors,
            hideBranding: !showBranding,
            showWatermark: false,
          });
    const dest = previewRef.current;
    dest.width = rendered.width;
    dest.height = rendered.height;
    dest.getContext("2d")?.drawImage(rendered, 0, 0);
  }, [activeReport, product, summaryComp, mode, accent, displayName, cardId, themeId, template.width, template.height, hideRepoNames, hideAuthors, showBranding]);

  if (!activeReport) {
    return (
      <EmptyState
        icon={<LayoutGrid className="w-7 h-7" />}
        title="Export Studio needs a report"
        description="Analyze local repositories or fetch a GitHub repository to generate Master Summary Posters, Portfolio Reports, Yearbooks, and Social Stories."
        action={
          <Button variant="primary" onClick={() => setPage("repositories")}>
            Add Repository
          </Button>
        }
      />
    );
  }

  const exportPng = async () => {
    const savePath = await api.pickSavePath(
      `git-wrapped-${product}-${activeReport.year}.png`,
      "png"
    );
    if (!savePath) return;
    setBusy(true);
    try {
      const canvas =
        product === "summary"
          ? renderSummaryPoster({
              report: activeReport,
              composition: summaryComp,
              mode,
              accent,
              displayName,
              hideRepoNames,
              showBranding,
              scale,
            })
          : renderShareCardToCanvas({
              report: activeReport,
              cardId,
              themeId,
              width: template.width,
              height: template.height,
              scale,
              accentOverride: accent,
              hideRepoNames,
              hideAuthors,
              hideBranding: !showBranding,
              showWatermark: false,
            });
      const res = await api.exportWrappedReport({
        reportId: activeReport.id,
        outputPath: savePath,
        format: "png",
        scope: "summaryCard",
        aspectRatio: "square1x1",
        theme: mode,
        privacy: { hideRepoNames, hideEmails: true, hideAuthors, hideFilePaths: false, showBranding },
        cardDataUrl: canvas.toDataURL("image/png"),
      });
      showNotice(`Saved PNG (${canvas.width}×${canvas.height}, ${formatBytes(res.bytesWritten)})`);
    } finally {
      setBusy(false);
    }
  };

  const exportPdf = async () => {
    const savePath = await api.pickSavePath(`git-wrapped-${product}-${activeReport.year}.pdf`, "pdf");
    if (!savePath) return;
    setBusy(true);
    try {
      const res = await api.exportWrappedReport({
        reportId: activeReport.id,
        outputPath: savePath,
        format: "pdf",
        scope: "fullReport",
        aspectRatio: "documentA4",
        theme: mode,
        privacy: { hideRepoNames, hideEmails: true, hideAuthors, hideFilePaths: hideRepoNames, showBranding },
        cardDataUrl: null,
      });
      showNotice(`Saved A4 PDF (${formatBytes(res.bytesWritten)})`);
    } finally {
      setBusy(false);
    }
  };

  const exportSvg = async () => {
    const savePath = await api.pickSavePath(`git-wrapped-${product}-${cardId}-${activeReport.year}.svg.zip`, "zip");
    if (!savePath) return;
    setBusy(true);
    try {
      const svg = renderShareCardToSvg({
        report: activeReport,
        cardId,
        themeId,
        width: template.width,
        height: template.height,
        accentOverride: accent,
        hideRepoNames,
        hideAuthors,
        hideBranding: !showBranding,
        showWatermark: false,
      });
      const res = await api.exportBatchZip({
        outputPath: savePath,
        files: [{ filename: `${cardId}.svg`, dataBase64: btoa(unescape(encodeURIComponent(svg))) }],
      });
      showNotice(`Saved Vector SVG (${formatBytes(res.bytesWritten)})`);
    } finally {
      setBusy(false);
    }
  };

  const exportSequenceZip = async () => {
    const savePath = await api.pickSavePath(`git-wrapped-${product}-${activeReport.year}.zip`, "zip");
    if (!savePath) return;
    setBusy(true);
    try {
      const files = activeSequence.map((item, i) => {
        const c = renderShareCardToCanvas({
          report: activeReport,
          cardId: item.id,
          themeId,
          width: template.width,
          height: template.height,
          scale: Math.min(scale, 2),
          accentOverride: accent,
          hideRepoNames,
          hideAuthors,
          hideBranding: !showBranding,
          showWatermark: false,
        });
        return { filename: `${String(i + 1).padStart(2, "0")}-${item.id}.png`, dataBase64: c.toDataURL("image/png") };
      });
      const res = await api.exportBatchZip({ outputPath: savePath, files });
      showNotice(`Exported ${files.length}-page ${product} ZIP (${formatBytes(res.bytesWritten)})`);
    } finally {
      setBusy(false);
    }
  };

  const isRemoteReport = activeReport.timezoneLabel.includes("GitHub API");
  const filteredRepos = activeReport.analytics.repositories.filter((r) => {
    const remote = r.path.startsWith("http");
    if (repoFilter === "online") return remote;
    if (repoFilter === "local") return !remote;
    return true;
  });

  const handleDownloadComplete = async () => {
    setBusy(true);
    try {
      const res = await downloadCompleteWrappedBundle(activeReport, {
        themeId,
        hideRepoNames,
        hideAuthors,
        showBranding,
      });
      if (res) {
        showNotice(`Downloaded complete Wrapped (${res.fileCount} files, ${formatBytes(res.bytesWritten)})`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadImages = async () => {
    setBusy(true);
    try {
      const res = await downloadAllWrappedAsImages(activeReport, {
        themeId,
        hideRepoNames,
        hideAuthors,
        showBranding,
      });
      if (res) {
        showNotice(`Downloaded ${res.fileCount} PNG images (${formatBytes(res.bytesWritten)})`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted mb-1">
            Export Studio • Git Wrapped
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Annual Reports &amp; Posters
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleDownloadImages} disabled={busy}>
            <FileArchive className="w-4 h-4" /> All Images (ZIP)
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownloadComplete} disabled={busy}>
            <FileArchive className="w-4 h-4" /> Full Wrapped
          </Button>
          <Button variant="secondary" size="sm" onClick={exportSvg} disabled={busy}>
            <FileCode className="w-4 h-4" /> SVG
          </Button>
          <Button variant="secondary" size="sm" onClick={exportPdf} disabled={busy}>
            <FileText className="w-4 h-4" /> PDF Report
          </Button>
          {(product === "yearbook" || product === "social-story") && (
            <Button variant="secondary" size="sm" onClick={exportSequenceZip} disabled={busy}>
              <FileArchive className="w-4 h-4" /> Sequence ZIP
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={exportPng} disabled={busy || product === "portfolio"}>
            <Download className="w-4 h-4" /> PNG ({scale}x)
          </Button>
        </div>
      </header>

      {/* Product Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        {(
          [
            ["summary", "Master Summary", "4 dense posters", LayoutGrid],
            ["portfolio", "Repo Portfolio", "All repos & stats", BookOpen],
            ["yearbook", "Yearbook", "9-page narrative", BookOpen],
            ["social-story", "Social Story", "10-slide sequence", Share2],
            ["developer-report", "Developer Report", "A4 PDF dossier", FileText],
          ] as const
        ).map(([id, label, desc, Icon]) => (
          <button
            key={id}
            onClick={() => setProduct(id)}
            className={`text-left rounded-xl border p-3 transition ${
              product === id ? "border-violet-500 bg-violet-500/12" : "border-line bg-surface-elevated hover:bg-surface-subtle"
            }`}
          >
            <Icon className={`w-4 h-4 mb-1.5 ${product === id ? "text-violet-400" : "text-ink-muted"}`} />
            <div className="text-xs font-bold text-ink">{label}</div>
            <div className="text-[11px] text-ink-faint">{desc}</div>
          </button>
        ))}
      </div>

      {product === "portfolio" ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Repository Portfolio ({filteredRepos.length})</h2>
              <p className="text-xs text-ink-muted">
                Source: {isRemoteReport ? "GitHub API (no local clone)" : "Local Read-Only Git"}
              </p>
            </div>
            <div className="flex gap-1.5 p-1 rounded-xl bg-surface-subtle border border-line">
              {(["all", "local", "online"] as const).map((f) => (
                <button key={f} onClick={() => setRepoFilter(f)} className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${repoFilter === f ? "bg-violet-500 text-white" : "text-ink-muted"}`}>{f}</button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-ink-muted">
                  <th className="py-2 pr-4">Repository</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 pr-4">Commits</th>
                  <th className="py-2 pr-4">Active Days</th>
                  <th className="py-2 pr-4">Primary Lang</th>
                  <th className="py-2">Window</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRepos.map((r) => (
                  <tr key={r.path}>
                    <td className="py-2.5 pr-4 font-semibold text-ink">{hideRepoNames ? "Repository" : r.name}</td>
                    <td className="py-2.5 pr-4 font-mono">{r.path.startsWith("http") ? "Online" : "Local"}</td>
                    <td className="py-2.5 pr-4 font-mono">{r.commits.toLocaleString()}</td>
                    <td className="py-2.5 pr-4 font-mono">{r.activeDays}</td>
                    <td className="py-2.5 pr-4">{r.topLanguage ?? "—"}</td>
                    <td className="py-2.5 text-ink-muted">{r.firstCommitDate ?? "—"} → {r.lastCommitDate ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid xl:grid-cols-12 gap-5 items-start">
          <Card className="xl:col-span-7 bg-surface-subtle/40">
            <div className="rounded-xl bg-black/50 p-4 flex items-center justify-center min-h-[440px]">
              <canvas ref={previewRef} className="max-w-full max-h-[580px] w-auto h-auto rounded-lg shadow-2xl" />
            </div>
          </Card>

          <div className="xl:col-span-5 space-y-4">
            <Card className="space-y-3">
              {product === "summary" ? (
                <>
                  <label className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
                    Summary Composition (4)
                  </label>
                  <div className="space-y-1.5">
                    {SUMMARY_COMPOSITIONS.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setSummaryComp(c.id)}
                        className={`w-full text-left rounded-xl border p-2.5 transition ${
                          summaryComp === c.id ? "border-violet-500 bg-violet-500/12" : "border-line bg-surface-subtle/40"
                        }`}
                      >
                        <div className="text-xs font-semibold text-ink">{c.name}</div>
                        <div className="text-[11px] text-ink-faint">{c.desc}</div>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setMode("dark")} className={`py-1.5 rounded-lg border text-xs font-medium ${mode === "dark" ? "border-violet-500 bg-violet-500/15 text-ink" : "border-line text-ink-muted"}`}>Dark</button>
                    <button onClick={() => setMode("light")} className={`py-1.5 rounded-lg border text-xs font-medium ${mode === "light" ? "border-violet-500 bg-violet-500/15 text-ink" : "border-line text-ink-muted"}`}>Light</button>
                  </div>
                  <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Optional header name" className="w-full rounded-lg bg-surface-subtle border border-line px-3 py-1.5 text-xs text-ink" />
                </>
              ) : (
                <>
                  <label className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
                    Page / Slide
                  </label>
                  <select value={cardId} onChange={(e) => setCardId(e.target.value as ShareCardId)} className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2 text-xs text-ink">
                    {activeSequence.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2 text-xs text-ink">
                    {SOCIAL_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.ratioLabel})</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STUDIO_THEMES.slice(0, 6).map((t) => (
                      <button key={t.id} onClick={() => setThemeId(t.id)} className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-medium ${themeId === t.id ? "border-violet-500 bg-violet-500/15 text-ink" : "border-line text-ink-muted"}`}>
                        <span className="w-3.5 h-3.5 rounded shrink-0" style={{ background: t.accent }} />
                        <span className="truncate">{t.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="grid grid-cols-3 gap-1">
                {([1, 2, 3] as const).map((s) => (
                  <button key={s} onClick={() => setScale(s)} className={`py-1.5 rounded-lg text-xs font-semibold border ${scale === s ? "bg-violet-500 text-white border-violet-500" : "border-line text-ink-muted"}`}>{s}x</button>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Accent colour</span>
                <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent" />
              </div>
            </Card>

            <Card className="divide-y divide-line">
              <Toggle checked={hideRepoNames} onChange={setHideRepoNames} label="Hide repository names" />
              <Toggle checked={hideAuthors} onChange={setHideAuthors} label="Hide author identities" />
              <Toggle checked={showBranding} onChange={setShowBranding} label="Optional Git Wrapped mark" />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
