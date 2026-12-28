export type NavPage =
  | "welcome"
  | "home"
  | "repositories"
  | "analytics"
  | "wrapped"
  | "studio"
  | "wallpapers"
  | "achievements"
  | "history"
  | "settings"
  | "about";

export interface AppInfo {
  name: string;
  version: string;
  tagline: string;
  os: string;
  arch: string;
}

export interface RepositoryInfo {
  id: string;
  name: string;
  path: string;
  isValid: boolean;
  isEmpty: boolean;
  isShallow: boolean;
  isBare: boolean;
  excluded: boolean;
  selected: boolean;
  defaultBranch: string | null;
  headCommit: string | null;
  commitCountEstimate: number | null;
  remoteUrl: string | null;
  lastCommitAt: string | null;
  lastAnalyzedAt: string | null;
  validationError: string | null;
}

export interface RepositoryValidationResult {
  path: string;
  isValid: boolean;
  name: string;
  isEmpty: boolean;
  isShallow: boolean;
  isBare: boolean;
  defaultBranch: string | null;
  remoteUrl: string | null;
  error: string | null;
}

export interface AnalysisConfig {
  repoPaths: string[];
  year: number;
  timezoneOffsetMinutes: number;
  timezoneLabel: string;
  includeMerges: boolean;
  authorFilter: string | null;
  comparePreviousYear: boolean;
}

export interface AnalysisProgress {
  jobId: string;
  stage: string;
  repoName: string;
  repoIndex: number;
  totalRepos: number;
  commitsProcessed: number;
  message: string;
  percent: number;
  cancelled: boolean;
}

export interface GeneralStats {
  totalCommits: number;
  uniqueCommits: number;
  mergeCommits: number;
  duplicateCommitsSkipped: number;
  activeDays: number;
  activeWeeks: number;
  activeMonths: number;
  totalRepositories: number;
  totalContributors: number;
  totalFilesModified: number;
  totalAdditions: number;
  totalDeletions: number;
  netLineChanges: number;
  averageCommitsPerActiveDay: number;
  averageLinesPerCommit: number;
}

export interface DailyActivity {
  date: string;
  commits: number;
  additions: number;
  deletions: number;
  level: number;
}

export interface NamedCount {
  label: string;
  commits: number;
  additions: number;
  deletions: number;
  percentage: number;
}

export interface StreakInfo {
  length: number;
  startDate: string | null;
  endDate: string | null;
}

export interface ActivityStats {
  daily: DailyActivity[];
  weekly: NamedCount[];
  monthly: NamedCount[];
  weekdayDistribution: NamedCount[];
  hourDistribution: NamedCount[];
  mostActiveDay: DailyActivity | null;
  mostActiveMonth: NamedCount | null;
  mostActiveWeekday: NamedCount | null;
  mostActiveHour: NamedCount | null;
  longestStreak: StreakInfo;
  currentStreak: StreakInfo;
  weekendCommits: number;
  nightCommits: number;
  earlyMorningCommits: number;
  lateNightPercentage: number;
  weekendPercentage: number;
  timestampNote: string;
}

export interface RepositoryStats {
  name: string;
  path: string;
  commits: number;
  additions: number;
  deletions: number;
  filesModified: number;
  contributors: number;
  percentage: number;
  firstCommitDate: string | null;
  lastCommitDate: string | null;
  activeDays: number;
  isShallow: boolean;
  monthlyCommits: NamedCount[];
  topLanguage: string | null;
}

export interface FileStat {
  path: string;
  repoName: string;
  commits: number;
  additions: number;
  deletions: number;
  language: string | null;
}

export interface DirectoryStat {
  directory: string;
  commits: number;
  additions: number;
  deletions: number;
  percentage: number;
}

export interface FileExtensionStat {
  extension: string;
  filesTouched: number;
  commits: number;
  additions: number;
  deletions: number;
  percentage: number;
}

export interface LanguageStat {
  language: string;
  color: string;
  filesTouched: number;
  commits: number;
  additions: number;
  deletions: number;
  percentage: number;
  isEstimate: boolean;
  monthly: number[];
}

export interface ContributorStat {
  name: string;
  email: string;
  commits: number;
  additions: number;
  deletions: number;
  activeDays: number;
  percentage: number;
}

export interface CommitHighlight {
  hash: string;
  shortHash: string;
  repoName: string;
  summary: string;
  authorName: string;
  date: string;
  additions: number;
  deletions: number;
  filesCount: number;
}

export interface AnalyticsResult {
  year: number;
  timezoneLabel: string;
  includeMerges: boolean;
  general: GeneralStats;
  activity: ActivityStats;
  repositories: RepositoryStats[];
  mostActiveRepository: RepositoryStats | null;
  topFiles: FileStat[];
  topDirectories: DirectoryStat[];
  topExtensions?: FileExtensionStat[];
  languages: LanguageStat[];
  contributors: ContributorStat[];
  firstCommit: CommitHighlight | null;
  lastCommit: CommitHighlight | null;
  largestCommit: CommitHighlight | null;
  warnings: string[];
  notes: string[];
}

export type AchievementRarity =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary";

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
  unlocked: boolean;
  unlockCondition: string;
  progressCurrent: number;
  progressTarget: number;
  progressPercent: number;
  supportingStats: string[];
}

export interface YearComparison {
  previousYear: number;
  currentCommits: number;
  previousCommits: number;
  commitsDeltaPercent: number | null;
  currentActiveDays: number;
  previousActiveDays: number;
  activeDaysDelta: number;
  currentLongestStreak: number;
  previousLongestStreak: number;
  currentAdditions: number;
  previousAdditions: number;
  currentDeletions: number;
  previousDeletions: number;
  currentRepositories: number;
  previousRepositories: number;
  summary: string;
}

export interface WrappedSlideDescriptor {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  theme: string;
}

export interface WrappedReport {
  id: string;
  createdAt: string;
  year: number;
  timezoneLabel: string;
  includeMerges: boolean;
  repoPaths: string[];
  repoNames: string[];
  analytics: AnalyticsResult;
  achievements: Achievement[];
  comparison: YearComparison | null;
  slides: WrappedSlideDescriptor[];
  developerPersona: string;
  developerPersonaDescription: string;
  personaReasons?: string[];
  narrativeHeadline?: string;
  peakMonthNarrative?: string;
  shareSummary: string;
}

export interface ReportSummary {
  id: string;
  createdAt: string;
  year: number;
  totalCommits: number;
  totalRepositories: number;
  activeDays: number;
  longestStreak: number;
  topLanguage: string | null;
  unlockedAchievements: number;
  developerPersona: string;
  repoNames: string[];
}

export interface UserPreferences {
  theme: "dark" | "light" | "system";
  defaultYear: number;
  timezoneOffsetMinutes: number;
  timezoneLabel: string;
  includeMerges: boolean;
  reducedMotion: boolean;
  hideRepoNamesOnExport: boolean;
  hideEmailsOnExport: boolean;
  hideAuthorsOnExport: boolean;
  hideFilePathsOnExport: boolean;
  showBrandingOnExport: boolean;
  onboardingCompleted: boolean;
}

export interface ExportPrivacyOptions {
  hideRepoNames: boolean;
  hideEmails: boolean;
  hideAuthors: boolean;
  hideFilePaths: boolean;
  showBranding: boolean;
}

export type ExportFormat = "json" | "svg" | "png" | "jpeg" | "pdf" | "zip";
export type ExportScope = "fullReport" | "summaryCard";
export type ExportAspectRatio =
  | "landscape16x9"
  | "square1x1"
  | "portrait9x16"
  | "documentA4";

export interface BatchExportFile {
  filename: string;
  dataBase64: string;
}

export interface BatchExportRequest {
  outputPath: string;
  files: BatchExportFile[];
}

export interface CloneProgress {
  jobId: string;
  url: string;
  repoName: string;
  stage: string;
  message: string;
  percent: number;
  cancelled: boolean;
}

export interface OnlineImportRequest {
  url: string;
  destinationDir: string | null;
}

export interface OnlineImportResult {
  repoInfo: RepositoryInfo;
  localPath: string;
  isTemporary: boolean;
  sourceUrl: string;
}

export interface GitHubRepoItem {
  id: number;
  name: string;
  full_name: string;
  clone_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  fork: boolean;
  updated_at: string;
}

export interface ExportRequest {
  reportId: string | null;
  outputPath: string;
  format: ExportFormat;
  scope: ExportScope;
  aspectRatio: ExportAspectRatio;
  theme: string;
  privacy: ExportPrivacyOptions;
  cardDataUrl: string | null;
}

export interface ExportResult {
  outputPath: string;
  format: string;
  bytesWritten: number;
  verified: boolean;
}
