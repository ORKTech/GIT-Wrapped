use chrono::Datelike;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Represents a discovered or registered local Git repository.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryInfo {
    pub id: String,
    pub name: String,
    pub path: String,
    pub is_valid: bool,
    pub is_empty: bool,
    pub is_shallow: bool,
    pub is_bare: bool,
    pub excluded: bool,
    pub selected: bool,
    pub default_branch: Option<String>,
    pub head_commit: Option<String>,
    pub commit_count_estimate: Option<u64>,
    pub remote_url: Option<String>,
    pub last_commit_at: Option<String>,
    pub last_analyzed_at: Option<String>,
    pub validation_error: Option<String>,
}

/// Result of validating a single filesystem path as a Git repository.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryValidationResult {
    pub path: String,
    pub is_valid: bool,
    pub name: String,
    pub is_empty: bool,
    pub is_shallow: bool,
    pub is_bare: bool,
    pub default_branch: Option<String>,
    pub remote_url: Option<String>,
    pub error: Option<String>,
}

/// Configuration for running an analysis job.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisConfig {
    pub repo_paths: Vec<String>,
    pub year: i32,
    pub timezone_offset_minutes: i32,
    pub timezone_label: String,
    pub include_merges: bool,
    pub author_filter: Option<String>,
    pub compare_previous_year: bool,
}

impl Default for AnalysisConfig {
    fn default() -> Self {
        Self {
            repo_paths: Vec::new(),
            year: chrono::Utc::now().year_ce().1 as i32,
            timezone_offset_minutes: 0,
            timezone_label: "UTC".to_string(),
            include_merges: false,
            author_filter: None,
            compare_previous_year: true,
        }
    }
}

/// Progress update emitted during repository analysis.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisProgress {
    pub job_id: String,
    pub stage: String,
    pub repo_name: String,
    pub repo_index: usize,
    pub total_repos: usize,
    pub commits_processed: u64,
    pub message: String,
    pub percent: f64,
    pub cancelled: bool,
}

/// Raw file change inside a commit extracted by git-engine.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileChange {
    pub path: String,
    pub old_path: Option<String>,
    pub status: FileChangeStatus,
    pub additions: u64,
    pub deletions: u64,
    pub is_binary: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum FileChangeStatus {
    Added,
    Modified,
    Deleted,
    Renamed,
    Copied,
    TypeChange,
    Other,
}

/// Raw commit record extracted read-only from Git.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawCommit {
    pub hash: String,
    pub short_hash: String,
    pub repo_name: String,
    pub repo_path: String,
    pub author_name: String,
    pub author_email: String,
    /// Author Unix timestamp in seconds (UTC).
    pub author_timestamp: i64,
    /// Original author timezone offset in minutes east of UTC.
    pub author_tz_offset_minutes: i32,
    pub committer_name: String,
    pub committer_email: String,
    pub committer_timestamp: i64,
    pub summary: String,
    pub is_merge: bool,
    pub parent_count: usize,
    pub additions: u64,
    pub deletions: u64,
    pub files: Vec<FileChange>,
}

/// Metadata extracted for a single repository during analysis.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RawRepositoryData {
    pub name: String,
    pub path: String,
    pub is_empty: bool,
    pub is_shallow: bool,
    pub is_bare: bool,
    pub default_branch: Option<String>,
    pub branches: Vec<String>,
    pub tags: Vec<String>,
    pub commits: Vec<RawCommit>,
    pub warnings: Vec<String>,
}

/// General high-level statistics.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GeneralStats {
    pub total_commits: u64,
    pub unique_commits: u64,
    pub merge_commits: u64,
    pub duplicate_commits_skipped: u64,
    pub active_days: u64,
    pub active_weeks: u64,
    pub active_months: u64,
    pub total_repositories: usize,
    pub total_contributors: usize,
    pub total_files_modified: u64,
    pub total_additions: u64,
    pub total_deletions: u64,
    pub net_line_changes: i64,
    pub average_commits_per_active_day: f64,
    pub average_lines_per_commit: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyActivity {
    pub date: String,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub level: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NamedCount {
    pub label: String,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StreakInfo {
    pub length: u64,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ActivityStats {
    pub daily: Vec<DailyActivity>,
    pub weekly: Vec<NamedCount>,
    pub monthly: Vec<NamedCount>,
    pub weekday_distribution: Vec<NamedCount>,
    pub hour_distribution: Vec<NamedCount>,
    pub most_active_day: Option<DailyActivity>,
    pub most_active_month: Option<NamedCount>,
    pub most_active_weekday: Option<NamedCount>,
    pub most_active_hour: Option<NamedCount>,
    pub longest_streak: StreakInfo,
    pub current_streak: StreakInfo,
    pub weekend_commits: u64,
    pub night_commits: u64,
    pub early_morning_commits: u64,
    pub late_night_percentage: f64,
    pub weekend_percentage: f64,
    pub timestamp_note: String,
}

impl Default for StreakInfo {
    fn default() -> Self {
        Self {
            length: 0,
            start_date: None,
            end_date: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryStats {
    pub name: String,
    pub path: String,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub files_modified: u64,
    pub contributors: usize,
    pub percentage: f64,
    pub first_commit_date: Option<String>,
    pub last_commit_date: Option<String>,
    pub active_days: u64,
    pub is_shallow: bool,
    pub monthly_commits: Vec<NamedCount>,
    pub top_language: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileStat {
    pub path: String,
    pub repo_name: String,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub language: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryStat {
    pub directory: String,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileExtensionStat {
    pub extension: String,
    pub files_touched: u64,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanguageStat {
    pub language: String,
    pub color: String,
    pub files_touched: u64,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub percentage: f64,
    pub is_estimate: bool,
    pub monthly: Vec<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributorStat {
    pub name: String,
    pub email: String,
    pub commits: u64,
    pub additions: u64,
    pub deletions: u64,
    pub active_days: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitHighlight {
    pub hash: String,
    pub short_hash: String,
    pub repo_name: String,
    pub summary: String,
    pub author_name: String,
    pub date: String,
    pub additions: u64,
    pub deletions: u64,
    pub files_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsResult {
    pub year: i32,
    pub timezone_label: String,
    pub include_merges: bool,
    pub general: GeneralStats,
    pub activity: ActivityStats,
    pub repositories: Vec<RepositoryStats>,
    pub most_active_repository: Option<RepositoryStats>,
    pub top_files: Vec<FileStat>,
    pub top_directories: Vec<DirectoryStat>,
    #[serde(default)]
    pub top_extensions: Vec<FileExtensionStat>,
    pub languages: Vec<LanguageStat>,
    pub contributors: Vec<ContributorStat>,
    pub first_commit: Option<CommitHighlight>,
    pub last_commit: Option<CommitHighlight>,
    pub largest_commit: Option<CommitHighlight>,
    pub warnings: Vec<String>,
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum AchievementRarity {
    Common,
    Uncommon,
    Rare,
    Epic,
    Legendary,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Achievement {
    pub id: String,
    pub name: String,
    pub description: String,
    pub icon: String,
    pub rarity: AchievementRarity,
    pub unlocked: bool,
    pub unlock_condition: String,
    pub progress_current: f64,
    pub progress_target: f64,
    pub progress_percent: f64,
    pub supporting_stats: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YearComparison {
    pub previous_year: i32,
    pub current_commits: u64,
    pub previous_commits: u64,
    pub commits_delta_percent: Option<f64>,
    pub current_active_days: u64,
    pub previous_active_days: u64,
    pub active_days_delta: i64,
    pub current_longest_streak: u64,
    pub previous_longest_streak: u64,
    pub current_additions: u64,
    pub previous_additions: u64,
    pub current_deletions: u64,
    pub previous_deletions: u64,
    pub current_repositories: usize,
    pub previous_repositories: usize,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedSlideDescriptor {
    pub id: String,
    pub index: usize,
    pub title: String,
    pub subtitle: String,
    pub theme: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedReport {
    pub id: String,
    pub created_at: String,
    pub year: i32,
    pub timezone_label: String,
    pub include_merges: bool,
    pub repo_paths: Vec<String>,
    pub repo_names: Vec<String>,
    pub analytics: AnalyticsResult,
    pub achievements: Vec<Achievement>,
    pub comparison: Option<YearComparison>,
    pub slides: Vec<WrappedSlideDescriptor>,
    pub developer_persona: String,
    pub developer_persona_description: String,
    #[serde(default)]
    pub persona_reasons: Vec<String>,
    #[serde(default)]
    pub narrative_headline: String,
    #[serde(default)]
    pub peak_month_narrative: String,
    pub share_summary: String,
}

/// Lightweight summary stored in History list.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReportSummary {
    pub id: String,
    pub created_at: String,
    pub year: i32,
    pub total_commits: u64,
    pub total_repositories: usize,
    pub active_days: u64,
    pub longest_streak: u64,
    pub top_language: Option<String>,
    pub unlocked_achievements: usize,
    pub developer_persona: String,
    pub repo_names: Vec<String>,
}

/// User application preferences persisted in SQLite.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserPreferences {
    pub theme: String,
    pub default_year: i32,
    pub timezone_offset_minutes: i32,
    pub timezone_label: String,
    pub include_merges: bool,
    pub reduced_motion: bool,
    pub hide_repo_names_on_export: bool,
    pub hide_emails_on_export: bool,
    pub hide_authors_on_export: bool,
    pub hide_file_paths_on_export: bool,
    pub show_branding_on_export: bool,
    pub onboarding_completed: bool,
}

impl Default for UserPreferences {
    fn default() -> Self {
        let local_offset = chrono::Local::now().offset().local_minus_utc() / 60;
        let sign = if local_offset >= 0 { "+" } else { "-" };
        let abs_mins = local_offset.abs();
        let tz_label = format!("UTC{}{:02}:{:02}", sign, abs_mins / 60, abs_mins % 60);
        Self {
            theme: "dark".to_string(),
            default_year: chrono::Local::now().year_ce().1 as i32,
            timezone_offset_minutes: local_offset,
            timezone_label: tz_label,
            include_merges: false,
            reduced_motion: false,
            hide_repo_names_on_export: false,
            hide_emails_on_export: true,
            hide_authors_on_export: false,
            hide_file_paths_on_export: false,
            show_branding_on_export: true,
            onboarding_completed: false,
        }
    }
}

/// Privacy redaction settings applied during export.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportPrivacyOptions {
    pub hide_repo_names: bool,
    pub hide_emails: bool,
    pub hide_authors: bool,
    pub hide_file_paths: bool,
    pub show_branding: bool,
}

impl Default for ExportPrivacyOptions {
    fn default() -> Self {
        Self {
            hide_repo_names: false,
            hide_emails: true,
            hide_authors: false,
            hide_file_paths: false,
            show_branding: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ExportFormat {
    Json,
    Svg,
    Png,
    Jpeg,
    Pdf,
    Zip,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchExportFile {
    pub filename: String,
    pub data_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchExportRequest {
    pub output_path: String,
    pub files: Vec<BatchExportFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloneProgress {
    pub job_id: String,
    pub url: String,
    pub repo_name: String,
    pub stage: String,
    pub message: String,
    pub percent: f64,
    pub cancelled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnlineImportRequest {
    pub url: String,
    pub destination_dir: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnlineImportResult {
    pub repo_info: RepositoryInfo,
    pub local_path: String,
    pub is_temporary: bool,
    pub source_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ExportScope {
    FullReport,
    SummaryCard,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ExportAspectRatio {
    Landscape16x9,
    Square1x1,
    Portrait9x16,
    DocumentA4,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportRequest {
    pub report_id: Option<String>,
    pub output_path: String,
    pub format: ExportFormat,
    pub scope: ExportScope,
    pub aspect_ratio: ExportAspectRatio,
    pub theme: String,
    pub privacy: ExportPrivacyOptions,
    pub card_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub output_path: String,
    pub format: String,
    pub bytes_written: u64,
    pub verified: bool,
}

/// Generic key-value metadata map helper.
pub type StringMap = BTreeMap<String, String>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_preferences_has_valid_timezone() {
        let prefs = UserPreferences::default();
        assert!(prefs.timezone_label.starts_with("UTC"));
        assert!(prefs.hide_emails_on_export);
        assert_eq!(prefs.theme, "dark");
    }

    #[test]
    fn default_privacy_hides_emails() {
        let p = ExportPrivacyOptions::default();
        assert!(p.hide_emails);
        assert!(p.show_branding);
    }
}
