import { useEffect, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Download, Monitor, Moon, Sun } from "lucide-react";
import { Button, Card, EmptyState, Toggle } from "../components/UI";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import { WALLPAPER_RESOLUTIONS } from "../studio/themes";
import {
  WALLPAPER_COLLECTIONS,
  WALLPAPER_DESIGNS,
  renderWallpaperV2,
  type WallpaperCollectionId,
  type WallpaperDensityMode,
} from "../studio/wallpaperEngine";
import { formatBytes } from "../utils/format";

export function WallpaperStudioPage() {
  const { activeReport, setPage, showNotice } = useApp();
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const [collectionId, setCollectionId] = useState<WallpaperCollectionId>("contribution-universe");
  const [designId, setDesignId] = useState("cu-atlas");
  const [density, setDensity] = useState<WallpaperDensityMode>("balanced");
  const [resId, setResId] = useState("1080p");
  const [customW, setCustomW] = useState(1920);
  const [customH, setCustomH] = useState(1080);
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [accent, setAccent] = useState("#3fb950");
  const [bgIntensity, setBgIntensity] = useState(0.85);
  const [dataVisibility, setDataVisibility] = useState(0.92);
  const [align, setAlign] = useState<"left" | "center" | "right">("center");
  const [safeArea, setSafeArea] = useState(true);
  const [showName, setShowName] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [showYear, setShowYear] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showStats, setShowStats] = useState(true);
  const [showBranding, setShowBranding] = useState(false);
  const [busy, setBusy] = useState(false);

  const designsInCollection = WALLPAPER_DESIGNS.filter((d) => d.collectionId === collectionId);
  const preset = WALLPAPER_RESOLUTIONS.find((r) => r.id === resId);
  const width = resId === "custom" ? customW : preset?.width ?? 1920;
  const height = resId === "custom" ? customH : preset?.height ?? 1080;

  useEffect(() => {
    if (!designsInCollection.some((d) => d.id === designId) && designsInCollection[0]) {
      setDesignId(designsInCollection[0].id);
    }
  }, [collectionId, designsInCollection, designId]);

  useEffect(() => {
    if (!activeReport || !previewRef.current) return;
    const scale = Math.min(1, 1080 / width);
    const canvas = renderWallpaperV2({
      report: activeReport,
      designId,
      width: Math.round(width * scale),
      height: Math.round(height * scale),
      mode,
      density,
      accent,
      bgIntensity,
      dataVisibility,
      align,
      safeArea,
      showName,
      displayName,
      showYear,
      showHeatmap,
      showStats,
      showBranding,
    });
    const dest = previewRef.current;
    dest.width = canvas.width;
    dest.height = canvas.height;
    dest.getContext("2d")?.drawImage(canvas, 0, 0);
  }, [
    activeReport,
    designId,
    density,
    width,
    height,
    mode,
    accent,
    bgIntensity,
    dataVisibility,
    align,
    safeArea,
    showName,
    displayName,
    showYear,
    showHeatmap,
    showStats,
    showBranding,
  ]);

  if (!activeReport) {
    return (
      <EmptyState
        icon={<Monitor className="w-7 h-7" />}
        title="Wallpaper Studio needs a report"
        description="Analyze a local repository or fetch a public GitHub repository to unlock 10 collections and 30 unique data-driven wallpapers."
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
      `git-wrapped-wallpaper-${activeReport.year}-${designId}-${width}x${height}.png`,
      "png"
    );
    if (!savePath) return;
    setBusy(true);
    try {
      const fullCanvas = renderWallpaperV2({
        report: activeReport,
        designId,
        width,
        height,
        mode,
        density,
        accent,
        bgIntensity,
        dataVisibility,
        align,
        safeArea,
        showName,
        displayName,
        showYear,
        showHeatmap,
        showStats,
        showBranding,
      });
      const res = await api.exportWrappedReport({
        reportId: activeReport.id,
        outputPath: savePath,
        format: "png",
        scope: "summaryCard",
        aspectRatio: "landscape16x9",
        theme: mode,
        privacy: { hideRepoNames: false, hideEmails: true, hideAuthors: false, hideFilePaths: false, showBranding },
        cardDataUrl: fullCanvas.toDataURL("image/png"),
      });
      showNotice(`Saved ${width}×${height} PNG wallpaper (${formatBytes(res.bytesWritten)})`);
    } finally {
      setBusy(false);
    }
  };

  const activeDesign = WALLPAPER_DESIGNS.find((d) => d.id === designId);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted mb-1">
            Wallpaper Studio • 10 Collections / 30 Unique Designs
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Data-Driven Wallpapers
          </h1>
        </div>
        <Button variant="primary" onClick={exportPng} disabled={busy}>
          <Download className="w-4 h-4" />
          Export PNG ({width}×{height})
        </Button>
      </header>

      <div className="grid xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-3">
          <Card className="p-3 bg-surface-subtle/40">
            <div className="flex items-center justify-between text-xs text-ink-muted mb-2 px-1">
              <span>{activeDesign?.name} — {activeDesign?.description}</span>
              <span className="font-mono">{width}×{height}</span>
            </div>
            <div className="rounded-xl bg-black/50 p-3 flex items-center justify-center overflow-hidden">
              <canvas ref={previewRef} className="max-w-full max-h-[500px] w-auto h-auto rounded-lg shadow-2xl border border-white/10" />
            </div>
          </Card>

          <div className="grid sm:grid-cols-3 gap-2.5">
            {designsInCollection.map((d) => (
              <button
                key={d.id}
                onClick={() => setDesignId(d.id)}
                className={`text-left rounded-xl border p-3 transition ${
                  designId === d.id
                    ? "border-violet-500 bg-violet-500/12"
                    : "border-line bg-surface-elevated hover:bg-surface-subtle"
                }`}
              >
                <div className="text-xs font-semibold text-ink">{d.name}</div>
                <div className="text-[11px] text-ink-faint mt-0.5">{d.description}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 space-y-4">
          <Card className="space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-ink-muted block">
              Collection (10)
            </label>
            <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {WALLPAPER_COLLECTIONS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCollectionId(c.id)}
                  className={`text-left rounded-lg border px-2.5 py-2 text-[11px] font-medium transition ${
                    collectionId === c.id
                      ? "border-violet-500 bg-violet-500/15 text-ink"
                      : "border-line bg-surface-subtle/40 text-ink-muted hover:text-ink"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-subtle border border-line">
              {(["art-first", "balanced", "data-first"] as const).map((dm) => (
                <button
                  key={dm}
                  onClick={() => setDensity(dm)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize transition ${
                    density === dm ? "bg-violet-500 text-white" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {dm.replace("-", " ")}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setMode("dark")} className={`flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium ${mode === "dark" ? "border-violet-500 bg-violet-500/15 text-ink" : "border-line text-ink-muted"}`}>
                <Moon className="w-3.5 h-3.5" /> Dark
              </button>
              <button onClick={() => setMode("light")} className={`flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium ${mode === "light" ? "border-violet-500 bg-violet-500/15 text-ink" : "border-line text-ink-muted"}`}>
                <Sun className="w-3.5 h-3.5" /> Light
              </button>
            </div>

            <select value={resId} onChange={(e) => setResId(e.target.value)} className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2 text-xs text-ink">
              {WALLPAPER_RESOLUTIONS.filter((r) => !r.id.startsWith("mobile")).map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
              <option value="custom">Custom Dimensions</option>
            </select>
            {resId === "custom" && (
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={customW} min={400} max={7680} onChange={(e) => setCustomW(Number(e.target.value))} className="rounded-lg bg-surface-subtle border border-line px-2.5 py-1.5 text-xs text-ink" />
                <input type="number" value={customH} min={400} max={4320} onChange={(e) => setCustomH(Number(e.target.value))} className="rounded-lg bg-surface-subtle border border-line px-2.5 py-1.5 text-xs text-ink" />
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, Icon]) => (
                <button key={a} onClick={() => setAlign(a)} className={`flex items-center justify-center py-1.5 rounded-lg border ${align === a ? "border-violet-500 bg-violet-500/15 text-ink" : "border-line text-ink-muted"}`}>
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Accent colour</span>
              <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="w-8 h-6 rounded cursor-pointer border-0 bg-transparent" />
            </div>

            <div className="space-y-2 text-xs text-ink-muted">
              <label className="block">
                Background intensity: {Math.round(bgIntensity * 100)}%
                <input type="range" min={0.15} max={1} step={0.05} value={bgIntensity} onChange={(e) => setBgIntensity(Number(e.target.value))} className="w-full accent-violet-500" />
              </label>
              <label className="block">
                Git data visibility: {Math.round(dataVisibility * 100)}%
                <input type="range" min={0.2} max={1} step={0.05} value={dataVisibility} onChange={(e) => setDataVisibility(Number(e.target.value))} className="w-full accent-violet-500" />
              </label>
            </div>
          </Card>

          <Card className="divide-y divide-line">
            <Toggle checked={safeArea} onChange={setSafeArea} label="Desktop icon-safe zone" />
            <Toggle checked={showYear} onChange={setShowYear} label="Show year" />
            <Toggle checked={showHeatmap} onChange={setShowHeatmap} label="Show heatmap" />
            <Toggle checked={showStats} onChange={setShowStats} label="Show subtle stats" />
            <Toggle checked={showName} onChange={setShowName} label="Show custom name" />
            {showName && (
              <div className="py-2">
                <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" className="w-full rounded-lg bg-surface-subtle border border-line px-3 py-1.5 text-xs text-ink" />
              </div>
            )}
            <Toggle checked={showBranding} onChange={setShowBranding} label="Optional Git Wrapped mark" />
          </Card>
        </div>
      </div>
    </div>
  );
}
