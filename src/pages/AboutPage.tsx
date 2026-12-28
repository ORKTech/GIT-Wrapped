import { Cpu, Heart, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Card } from "../components/UI";
import { useApp } from "../stores/AppContext";

export function AboutPage() {
  const { appInfo } = useApp();

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400 flex items-center justify-center shadow-glow">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            GIT <span className="gradient-text">WRAPPED</span>
          </h1>
          <p className="text-sm text-ink-muted">
            Your year in code. • A local-first developer analytics experience.
          </p>
          <p className="text-xs text-violet-400 font-semibold mt-0.5">
            v{appInfo.version} ({appInfo.os}/{appInfo.arch})
          </p>
        </div>
      </header>

      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Privacy &amp; Security Guarantees
        </div>
        <ul className="space-y-2 text-sm text-ink-muted">
          <li>• 100% local analysis — zero cloud uploads or telemetry.</li>
          <li>• Strict read-only repository access using Rust + libgit2.</li>
          <li>• Online clones disable Git hooks and symlinks automatically.</li>
          <li>• Export redaction controls let you hide repo names, emails, authors, and paths.</li>
        </ul>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Cpu className="w-4 h-4 text-violet-400" />
          Architecture &amp; Stack
        </div>
        <p className="text-sm text-ink-muted">
          Built with Tauri 2, a modular Rust Cargo workspace (`git-engine`,
          `repository-discovery`, `analytics-engine`, `achievements-engine`,
          `report-engine`, `export-engine`, and a shared CLI), SQLite local storage,
          and React + TypeScript + Tailwind CSS + Framer Motion + Recharts.
        </p>
      </Card>

      <Card className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Heart className="w-4 h-4 text-pink-400" />
          Acknowledgements
        </div>
        <p className="text-sm text-ink-muted">
          Git Wrapped is made possible by the open-source Rust, Tauri, libgit2,
          SQLite, React, Framer Motion, Recharts, and Lucide communities.
        </p>
      </Card>

      <Card className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Lock className="w-4 h-4 text-amber-400" />
          License
        </div>
        <p className="text-sm text-ink-muted">
          Open-source software distributed under the MIT License.
        </p>
      </Card>
    </div>
  );
}
