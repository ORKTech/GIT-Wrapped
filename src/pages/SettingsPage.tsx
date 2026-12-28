import { useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "../services/api";
import { useApp } from "../stores/AppContext";
import { AVAILABLE_TIMEZONES } from "../utils/format";
import { Button, Card, Toggle } from "../components/UI";

export function SettingsPage() {
  const {
    preferences,
    updatePreferences,
    refreshRepositories,
    refreshHistory,
    setActiveReport,
    showNotice,
  } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClear = async () => {
    await api.clearApplicationData();
    setActiveReport(null);
    await Promise.all([refreshRepositories(), refreshHistory()]);
    setConfirmClear(false);
    showNotice("All local cached data and preferences have been cleared.");
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400 mb-1">
          Settings
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">
          Preferences
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Customize appearance, analytics rules, and export privacy defaults.
        </p>
      </header>

      <Card className="space-y-4">
        <h2 className="text-sm font-semibold text-ink">Appearance</h2>
        <div className="grid sm:grid-cols-3 gap-2">
          {(["dark", "light", "system"] as const).map((t) => (
            <button
              key={t}
              onClick={() => updatePreferences({ ...preferences, theme: t })}
              className={`rounded-xl border py-2.5 px-4 text-sm font-medium capitalize transition ${
                preferences.theme === t
                  ? "border-violet-500 bg-violet-500/15 text-ink"
                  : "border-line bg-surface-subtle/40 text-ink-muted hover:text-ink"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <Toggle
          checked={preferences.reducedMotion}
          onChange={(v) =>
            updatePreferences({ ...preferences, reducedMotion: v })
          }
          label="Reduced motion"
          description="Disable counter and slide transition animations in the Wrapped story."
        />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-sm font-semibold text-ink">Analysis Rules</h2>
        <div>
          <label className="text-xs font-medium text-ink-muted block mb-1.5">
            Reporting Timezone
          </label>
          <select
            value={preferences.timezoneOffsetMinutes}
            onChange={(e) => {
              const offset = Number(e.target.value);
              const tz = AVAILABLE_TIMEZONES.find(
                (z) => z.offsetMinutes === offset
              );
              updatePreferences({
                ...preferences,
                timezoneOffsetMinutes: offset,
                timezoneLabel: tz?.label ?? `UTC${offset >= 0 ? "+" : ""}${offset / 60}`,
              });
            }}
            className="w-full rounded-xl bg-surface-subtle border border-line px-3 py-2 text-sm text-ink"
          >
            {AVAILABLE_TIMEZONES.map((z) => (
              <option key={z.offsetMinutes} value={z.offsetMinutes}>
                {z.label}
              </option>
            ))}
          </select>
        </div>

        <Toggle
          checked={preferences.includeMerges}
          onChange={(v) =>
            updatePreferences({ ...preferences, includeMerges: v })
          }
          label="Include merge commits"
          description="Count merge commits in total commit and activity charts."
        />
      </Card>

      <Card className="divide-y divide-line">
        <h2 className="text-sm font-semibold text-ink pb-2">
          Default Export Privacy
        </h2>
        <Toggle
          checked={preferences.hideEmailsOnExport}
          onChange={(v) =>
            updatePreferences({ ...preferences, hideEmailsOnExport: v })
          }
          label="Hide email addresses by default"
        />
        <Toggle
          checked={preferences.hideRepoNamesOnExport}
          onChange={(v) =>
            updatePreferences({ ...preferences, hideRepoNamesOnExport: v })
          }
          label="Hide repository names by default"
        />
        <Toggle
          checked={preferences.hideAuthorsOnExport}
          onChange={(v) =>
            updatePreferences({ ...preferences, hideAuthorsOnExport: v })
          }
          label="Hide author identities by default"
        />
        <Toggle
          checked={preferences.hideFilePathsOnExport}
          onChange={(v) =>
            updatePreferences({ ...preferences, hideFilePathsOnExport: v })
          }
          label="Hide file paths by default"
        />
        <Toggle
          checked={preferences.showBrandingOnExport}
          onChange={(v) =>
            updatePreferences({ ...preferences, showBrandingOnExport: v })
          }
          label="Include Git Wrapped branding on exports"
        />
      </Card>

      <Card className="border-rose-500/30">
        <h2 className="text-sm font-semibold text-rose-400 mb-1">
          Clear Local Data
        </h2>
        <p className="text-xs text-ink-muted mb-4">
          Removes all saved reports, repository references, and preferences from
          Git Wrapped&apos;s SQLite database. Your actual Git repositories on disk
          are never touched.
        </p>
        {confirmClear ? (
          <div className="flex gap-2">
            <Button variant="danger" size="sm" onClick={handleClear}>
              Confirm Clear All
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClear(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmClear(true)}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Cached Data
          </Button>
        )}
      </Card>
    </div>
  );
}
