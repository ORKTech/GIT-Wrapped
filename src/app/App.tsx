import { ExportDialog } from "../components/ExportDialog";
import { ProgressOverlay, ToastBanner } from "../components/UI";
import { AppShell } from "../layouts/AppShell";
import { AboutPage } from "../pages/AboutPage";
import { AchievementsPage } from "../pages/AchievementsPage";
import { AnalyticsPage } from "../pages/AnalyticsPage";
import { ExportStudioPage } from "../pages/ExportStudioPage";
import { HistoryPage } from "../pages/HistoryPage";
import { HomePage } from "../pages/HomePage";
import { RepositoriesPage } from "../pages/RepositoriesPage";
import { SettingsPage } from "../pages/SettingsPage";
import { WallpaperStudioPage } from "../pages/WallpaperStudioPage";
import { WelcomePage } from "../pages/WelcomePage";
import { WrappedPage } from "../pages/WrappedPage";
import { AppProvider, useApp } from "../stores/AppContext";

function Router() {
  const {
    page,
    bootstrapped,
    analyzing,
    progress,
    cancelActiveAnalysis,
    error,
    notice,
    clearError,
  } = useApp();

  if (!bootstrapped) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-surface text-ink-muted text-sm">
        Loading Git Wrapped...
      </div>
    );
  }

  const renderPage = () => {
    switch (page) {
      case "welcome":
        return <WelcomePage />;
      case "repositories":
        return <RepositoriesPage />;
      case "analytics":
        return <AnalyticsPage />;
      case "wrapped":
        return <WrappedPage />;
      case "studio":
        return <ExportStudioPage />;
      case "wallpapers":
        return <WallpaperStudioPage />;
      case "achievements":
        return <AchievementsPage />;
      case "history":
        return <HistoryPage />;
      case "settings":
        return <SettingsPage />;
      case "about":
        return <AboutPage />;
      case "home":
      default:
        return <HomePage />;
    }
  };

  return (
    <>
      {page === "welcome" || page === "wrapped" ? (
        renderPage()
      ) : (
        <AppShell>{renderPage()}</AppShell>
      )}

      {analyzing && progress && (
        <ProgressOverlay
          message={progress.message}
          percent={progress.percent}
          onCancel={cancelActiveAnalysis}
        />
      )}

      <ExportDialog />

      <ToastBanner error={error} notice={notice} onClearError={clearError} />
    </>
  );
}

export function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  );
}
