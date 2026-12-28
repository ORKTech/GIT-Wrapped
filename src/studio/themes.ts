export type StudioThemeId =
  | "wrapped"
  | "github-dark"
  | "editorial"
  | "cyberpunk"
  | "minimal-premium"
  | "terminal"
  | "aurora"
  | "monochrome"
  | "solarized"
  | "paper";

export interface StudioTheme {
  id: StudioThemeId;
  name: string;
  family: string;
  tagline: string;
  isLight: boolean;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  orb1: string;
  orb2: string;
  orb3: string;
  ink: string;
  muted: string;
  faint: string;
  accent: string;
  accent2: string;
  accent3: string;
  cardBg: string;
  cardStroke: string;
  divider: string;
  fontDisplay: string;
  fontBody: string;
  fontMono: string;
  layoutStyle: "wrapped" | "github" | "editorial" | "cyberpunk" | "minimal" | "terminal";
}

export const STUDIO_THEMES: StudioTheme[] = [
  {
    id: "wrapped",
    name: "Vibrant Wrapped",
    family: "Spotify Wrapped Inspired",
    tagline: "Bold type, kinetic color blocks & storytelling",
    isLight: false,
    bgStart: "#100526",
    bgMid: "#240a4d",
    bgEnd: "#0b1a2e",
    orb1: "rgba(255,46,147,0.52)",
    orb2: "rgba(124,58,237,0.48)",
    orb3: "rgba(255,159,28,0.40)",
    ink: "#ffffff",
    muted: "#f1e9ff",
    faint: "rgba(255,255,255,0.62)",
    accent: "#ff2e93",
    accent2: "#00f5d4",
    accent3: "#ffbe0b",
    cardBg: "rgba(255,255,255,0.09)",
    cardStroke: "rgba(255,255,255,0.22)",
    divider: "rgba(255,255,255,0.18)",
    fontDisplay: "Inter, 'Segoe UI Black', 'Segoe UI', system-ui, sans-serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
    layoutStyle: "wrapped",
  },
  {
    id: "github-dark",
    name: "GitHub Dark",
    family: "GitHub Dark",
    tagline: "Charcoal canvas, green contribution matrix & crisp stats",
    isLight: false,
    bgStart: "#0d1117",
    bgMid: "#0d1117",
    bgEnd: "#090c10",
    orb1: "rgba(46,160,67,0.22)",
    orb2: "rgba(56,139,253,0.16)",
    orb3: "rgba(35,134,54,0.12)",
    ink: "#f0f6fc",
    muted: "#8b949e",
    faint: "#6e7681",
    accent: "#3fb950",
    accent2: "#58a6ff",
    accent3: "#d29922",
    cardBg: "rgba(22,27,34,0.88)",
    cardStroke: "#30363d",
    divider: "#21262d",
    fontDisplay: "'Segoe UI', Inter, system-ui, sans-serif",
    fontBody: "'Segoe UI', Inter, system-ui, sans-serif",
    fontMono: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
    layoutStyle: "github",
  },
  {
    id: "editorial",
    name: "Editorial Magazine",
    family: "Editorial / Magazine",
    tagline: "Asymmetric grids, serif numerals & gallery poise",
    isLight: true,
    bgStart: "#faf8f4",
    bgMid: "#f5f1e8",
    bgEnd: "#ece6d9",
    orb1: "rgba(180,83,9,0.06)",
    orb2: "rgba(20,20,19,0.03)",
    orb3: "rgba(180,83,9,0.04)",
    ink: "#141413",
    muted: "#57534e",
    faint: "#8a8278",
    accent: "#b45309",
    accent2: "#141413",
    accent3: "#7c2d12",
    cardBg: "rgba(255,255,255,0.58)",
    cardStroke: "rgba(20,20,19,0.16)",
    divider: "rgba(20,20,19,0.18)",
    fontDisplay: "Georgia, 'Times New Roman', serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, monospace",
    layoutStyle: "editorial",
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk Neon",
    family: "Cyberpunk / Neon",
    tagline: "Electric cyan, magenta telemetry & sharp HUD lines",
    isLight: false,
    bgStart: "#06030d",
    bgMid: "#120624",
    bgEnd: "#040d18",
    orb1: "rgba(255,0,128,0.34)",
    orb2: "rgba(0,245,255,0.28)",
    orb3: "rgba(168,85,247,0.24)",
    ink: "#f8fafc",
    muted: "#c4b5fd",
    faint: "#67e8f9",
    accent: "#ff2a85",
    accent2: "#00f5ff",
    accent3: "#fde047",
    cardBg: "rgba(12,6,26,0.72)",
    cardStroke: "rgba(0,245,255,0.45)",
    divider: "rgba(255,42,133,0.42)",
    fontDisplay: "'Segoe UI', Inter, system-ui, sans-serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'Cascadia Code', Consolas, monospace",
    layoutStyle: "cyberpunk",
  },
  {
    id: "minimal-premium",
    name: "Minimal Premium",
    family: "Minimal Premium",
    tagline: "Restrained palette, architectural spacing & calm precision",
    isLight: false,
    bgStart: "#09090b",
    bgMid: "#0f0f12",
    bgEnd: "#09090b",
    orb1: "rgba(255,255,255,0.06)",
    orb2: "rgba(161,161,170,0.05)",
    orb3: "rgba(255,255,255,0.03)",
    ink: "#fafafa",
    muted: "#a1a1aa",
    faint: "#71717a",
    accent: "#e4e4e7",
    accent2: "#a78bfa",
    accent3: "#52525b",
    cardBg: "rgba(255,255,255,0.03)",
    cardStroke: "rgba(255,255,255,0.10)",
    divider: "rgba(255,255,255,0.12)",
    fontDisplay: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, monospace",
    layoutStyle: "minimal",
  },
  {
    id: "terminal",
    name: "Developer Terminal",
    family: "Developer Terminal",
    tagline: "Authentic shell window, prompt chrome & phosphor green",
    isLight: false,
    bgStart: "#040806",
    bgMid: "#07100b",
    bgEnd: "#030604",
    orb1: "rgba(34,197,94,0.16)",
    orb2: "rgba(16,185,129,0.08)",
    orb3: "rgba(34,197,94,0.06)",
    ink: "#dcfce7",
    muted: "#4ade80",
    faint: "#16a34a",
    accent: "#22c55e",
    accent2: "#38bdf8",
    accent3: "#facc15",
    cardBg: "rgba(0,0,0,0.62)",
    cardStroke: "rgba(34,197,94,0.42)",
    divider: "rgba(34,197,94,0.28)",
    fontDisplay: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
    fontBody: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
    fontMono: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
    layoutStyle: "terminal",
  },
  {
    id: "aurora",
    name: "Aurora",
    family: "Atmospheric",
    tagline: "Soft northern lights gradient field",
    isLight: false,
    bgStart: "#0a071b",
    bgMid: "#191136",
    bgEnd: "#0a212e",
    orb1: "rgba(236,72,153,0.34)",
    orb2: "rgba(6,182,212,0.32)",
    orb3: "rgba(139,92,246,0.28)",
    ink: "#ffffff",
    muted: "#cbd5e1",
    faint: "#94a3b8",
    accent: "#f472b6",
    accent2: "#22d3ee",
    accent3: "#a78bfa",
    cardBg: "rgba(255,255,255,0.07)",
    cardStroke: "rgba(255,255,255,0.16)",
    divider: "rgba(255,255,255,0.14)",
    fontDisplay: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, monospace",
    layoutStyle: "wrapped",
  },
  {
    id: "monochrome",
    name: "Monochrome",
    family: "Minimal Premium",
    tagline: "Stark Swiss black & white",
    isLight: false,
    bgStart: "#050505",
    bgMid: "#0d0d0d",
    bgEnd: "#050505",
    orb1: "rgba(255,255,255,0.05)",
    orb2: "rgba(255,255,255,0.02)",
    orb3: "rgba(255,255,255,0.02)",
    ink: "#ffffff",
    muted: "#a3a3a3",
    faint: "#737373",
    accent: "#ffffff",
    accent2: "#d4d4d4",
    accent3: "#525252",
    cardBg: "rgba(255,255,255,0.03)",
    cardStroke: "rgba(255,255,255,0.22)",
    divider: "rgba(255,255,255,0.18)",
    fontDisplay: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, monospace",
    layoutStyle: "minimal",
  },
  {
    id: "solarized",
    name: "Solarized",
    family: "Developer Classic",
    tagline: "Iconic Ethan Schoonover palette",
    isLight: false,
    bgStart: "#002b36",
    bgMid: "#073642",
    bgEnd: "#00212b",
    orb1: "rgba(42,161,152,0.22)",
    orb2: "rgba(38,139,210,0.18)",
    orb3: "rgba(203,75,22,0.12)",
    ink: "#eee8d5",
    muted: "#93a1a1",
    faint: "#657b83",
    accent: "#2aa198",
    accent2: "#268bd2",
    accent3: "#cb4b16",
    cardBg: "rgba(7,54,66,0.72)",
    cardStroke: "rgba(147,161,161,0.26)",
    divider: "rgba(147,161,161,0.20)",
    fontDisplay: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, monospace",
    layoutStyle: "github",
  },
  {
    id: "paper",
    name: "Warm Paper",
    family: "Editorial / Magazine",
    tagline: "Tactile print-inspired light canvas",
    isLight: true,
    bgStart: "#fffdf8",
    bgMid: "#f8f3e8",
    bgEnd: "#ede5d5",
    orb1: "rgba(234,88,12,0.06)",
    orb2: "rgba(79,70,229,0.05)",
    orb3: "rgba(20,20,19,0.03)",
    ink: "#1c1917",
    muted: "#57534e",
    faint: "#8a8177",
    accent: "#ea580c",
    accent2: "#4f46e5",
    accent3: "#1c1917",
    cardBg: "rgba(255,255,255,0.76)",
    cardStroke: "rgba(28,25,23,0.12)",
    divider: "rgba(28,25,23,0.16)",
    fontDisplay: "Georgia, 'Times New Roman', serif",
    fontBody: "Inter, 'Segoe UI', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, monospace",
    layoutStyle: "editorial",
  },
];

export function getStudioTheme(id: StudioThemeId): StudioTheme {
  return STUDIO_THEMES.find((t) => t.id === id) ?? STUDIO_THEMES[0];
}

export interface SocialTemplate {
  id: string;
  label: string;
  category: "social" | "wallpaper" | "print";
  platform: string;
  ratioLabel: string;
  width: number;
  height: number;
}

export const SOCIAL_TEMPLATES: SocialTemplate[] = [
  { id: "ig-story", label: "Instagram Story", category: "social", platform: "Instagram", ratioLabel: "9:16", width: 1080, height: 1920 },
  { id: "ig-portrait", label: "Instagram Portrait", category: "social", platform: "Instagram", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "ig-square", label: "Instagram Square", category: "social", platform: "Instagram", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "li-post", label: "LinkedIn Post", category: "social", platform: "LinkedIn", ratioLabel: "1:1", width: 1200, height: 1200 },
  { id: "li-landscape", label: "LinkedIn Landscape", category: "social", platform: "LinkedIn", ratioLabel: "1.91:1", width: 1200, height: 627 },
  { id: "x-post", label: "X / Twitter Post", category: "social", platform: "X", ratioLabel: "16:9", width: 1600, height: 900 },
  { id: "whatsapp-card", label: "WhatsApp Share Card", category: "social", platform: "WhatsApp", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "wp-1080p", label: "Full HD Wallpaper", category: "wallpaper", platform: "Desktop", ratioLabel: "16:9", width: 1920, height: 1080 },
  { id: "wp-1440p", label: "2K QHD Wallpaper", category: "wallpaper", platform: "Desktop", ratioLabel: "16:9", width: 2560, height: 1440 },
  { id: "wp-4k", label: "4K UHD Wallpaper", category: "wallpaper", platform: "Desktop", ratioLabel: "16:9", width: 3840, height: 2160 },
  { id: "wp-ultrawide", label: "Ultrawide Wallpaper", category: "wallpaper", platform: "Ultrawide", ratioLabel: "21:9", width: 3440, height: 1440 },
  { id: "a4-report", label: "A4 Print Report", category: "print", platform: "Print", ratioLabel: "A4", width: 1240, height: 1754 },
];

export type ShareCardId =
  | "year-in-code"
  | "total-commits"
  | "peak-month"
  | "active-weekday"
  | "peak-hour"
  | "consistency"
  | "longest-streak"
  | "repositories"
  | "biggest-project"
  | "languages"
  | "heatmap"
  | "timeline"
  | "monthly-comparison"
  | "personality"
  | "yearly-stats"
  | "achievements";

export interface ShareCardMeta {
  id: ShareCardId;
  title: string;
  subtitle: string;
}

export const SHARE_CARDS: ShareCardMeta[] = [
  { id: "year-in-code", title: "My Git Year", subtitle: "Overall yearly summary poster" },
  { id: "total-commits", title: "Total Commits", subtitle: "Monumental commit highlight" },
  { id: "peak-month", title: "Most Productive Month", subtitle: "When momentum peaked" },
  { id: "active-weekday", title: "Most Productive Weekday", subtitle: "Weekly rhythm distribution" },
  { id: "peak-hour", title: "Most Productive Hour", subtitle: "Commit author clock distribution" },
  { id: "consistency", title: "Contribution Consistency", subtitle: "Active days, weeks & months" },
  { id: "longest-streak", title: "Longest Streak", subtitle: "Consecutive active days" },
  { id: "repositories", title: "Repository Breakdown", subtitle: "Top projects ranked" },
  { id: "biggest-project", title: "Most Active Repository", subtitle: "Spotlight on #1 repo" },
  { id: "languages", title: "Language Breakdown", subtitle: "Estimated toolkit share" },
  { id: "heatmap", title: "Commit Activity Heatmap", subtitle: "Full 365-day matrix" },
  { id: "timeline", title: "Development Timeline", subtitle: "First, largest & last commit" },
  { id: "monthly-comparison", title: "Monthly Activity Comparison", subtitle: "12-month bar comparison" },
  { id: "personality", title: "Coding Personality", subtitle: "Explainable developer archetype" },
  { id: "yearly-stats", title: "Yearly Developer Stats", subtitle: "Lines, files, repos & averages" },
  { id: "achievements", title: "Achievement Card", subtitle: "Milestones unlocked" },
];

export type WallpaperLayoutId =
  | "minimal-stats"
  | "developer-dashboard"
  | "dark-futuristic"
  | "gradient-abstract"
  | "heatmap"
  | "minimal-typography"
  | "terminal"
  | "data-art";

export const WALLPAPER_LAYOUTS: { id: WallpaperLayoutId; name: string; desc: string }[] = [
  { id: "heatmap", name: "Contribution Heatmap", desc: "Glowing 365-day matrix + hero KPIs" },
  { id: "minimal-typography", name: "Editorial Typography", desc: "Giant sculptural year & subtle stats" },
  { id: "data-art", name: "Generative Data Art", desc: "Geometric waveform built from commits" },
  { id: "developer-dashboard", name: "Developer Grid", desc: "Architectural stat blocks & languages" },
  { id: "dark-futuristic", name: "Cyber HUD", desc: "Precision rings & electric accents" },
  { id: "terminal", name: "Shell Window", desc: "Crisp command-line summary frame" },
  { id: "minimal-stats", name: "Minimalist Strip", desc: "Calm icon-friendly horizontal strip" },
  { id: "gradient-abstract", name: "Abstract Waves", desc: "Flowing ambient color geometry" },
];

export const WALLPAPER_RESOLUTIONS: { id: string; label: string; width: number; height: number }[] = [
  { id: "1080p", label: "1920 × 1080 (Full HD)", width: 1920, height: 1080 },
  { id: "1440p", label: "2560 × 1440 (2K QHD)", width: 2560, height: 1440 },
  { id: "4k", label: "3840 × 2160 (4K UHD)", width: 3840, height: 2160 },
  { id: "ultrawide", label: "3440 × 1440 (Ultrawide)", width: 3440, height: 1440 },
  { id: "mobile-fhd", label: "1080 × 1920 (Mobile HD)", width: 1080, height: 1920 },
  { id: "mobile-qhd", label: "1440 × 3200 (Mobile QHD+)", width: 1440, height: 3200 },
];

export const FONT_OPTIONS: { id: string; label: string; stack: string }[] = [
  { id: "theme", label: "Theme Default", stack: "" },
  { id: "inter", label: "Inter / Geometric Sans", stack: "Inter, 'Segoe UI', system-ui, sans-serif" },
  { id: "serif", label: "Editorial Serif", stack: "Georgia, 'Times New Roman', serif" },
  { id: "mono", label: "JetBrains Mono", stack: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace" },
];
