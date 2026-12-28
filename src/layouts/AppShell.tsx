import React from "react";
import {
  BarChart3,
  FolderGit2,
  History,
  Home,
  Info,
  Monitor,
  Moon,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
} from "lucide-react";
import { useApp } from "../stores/AppContext";
import type { NavPage } from "../types/models";

const NAV_ITEMS: { id: NavPage; label: string; icon: React.ReactNode }[] = [
  { id: "home", label: "Home", icon: <Home className="w-4 h-4" /> },
  {
    id: "repositories",
    label: "Repositories",
    icon: <FolderGit2 className="w-4 h-4" />,
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: <BarChart3 className="w-4 h-4" />,
  },
  {
    id: "wrapped",
    label: "Wrapped",
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: "studio",
    label: "Export Studio",
    icon: <Palette className="w-4 h-4" />,
  },
  {
    id: "wallpapers",
    label: "Wallpapers",
    icon: <Monitor className="w-4 h-4" />,
  },
  {
    id: "achievements",
    label: "Achievements",
    icon: <Trophy className="w-4 h-4" />,
  },
  { id: "history", label: "History", icon: <History className="w-4 h-4" /> },
  {
    id: "settings",
    label: "Settings",
    icon: <Settings className="w-4 h-4" />,
  },
  { id: "about", label: "About", icon: <Info className="w-4 h-4" /> },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { page, setPage, preferences, updatePreferences, appInfo } = useApp();

  const toggleTheme = () => {
    const next = preferences.theme === "dark" ? "light" : "dark";
    updatePreferences({ ...preferences, theme: next });
  };

  return (
    <div className="flex h-full w-full bg-surface text-ink overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-line bg-surface-elevated/70 flex flex-col justify-between p-4 select-none">
        <div>
          {/* Brand mark */}
          <button
            onClick={() => setPage("home")}
            className="flex items-center gap-3 px-2 py-2 mb-6 w-full text-left rounded-xl hover:bg-surface-subtle transition"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-ink">
                Git Wrapped
              </div>
              <div className="text-[11px] text-ink-faint">Your year in code</div>
            </div>
          </button>

          {/* Navigation */}
          <nav className="space-y-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? "bg-gradient-to-r from-violet-500/20 to-fuchsia-500/10 text-ink border border-violet-500/30"
                      : "text-ink-muted hover:text-ink hover:bg-surface-subtle border border-transparent"
                  }`}
                >
                  <span className={active ? "text-violet-400" : "opacity-80"}>
                    {item.icon}
                  </span>
                  {item.label}
                  {item.id === "wrapped" && (
                    <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white">
                      Story
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom status & theme switcher */}
        <div className="space-y-3 pt-4 border-t border-line">
          <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>100% local &amp; offline</span>
          </div>
          <div className="flex items-center justify-between px-2">
            <div>
              <span className="text-[11px] text-ink-faint block">v{appInfo.version}</span>
              <span className="text-[10px] text-ink-faint/80 block">Git Wrapped</span>
            </div>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle transition"
              title={`Switch to ${preferences.theme === "dark" ? "light" : "dark"} mode`}
              aria-label="Toggle theme"
            >
              {preferences.theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <main className="flex-1 overflow-y-auto relative">
        <div className="max-w-6xl mx-auto p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
