use crate::events::ANALYSIS_PROGRESS_EVENT;
use crate::state::AppState;
use analytics_engine::unified::unify_repositories;
use export_engine::{export_batch_zip, export_report};
use git_engine::online_clone::{clone_repository_safe, repo_name_from_url};
use git_engine::remote_github::{
    fetch_github_profile_repos, fetch_github_repository_data, ProfileRepoSummary, RemoteDiagnostics,
};
use git_engine::{extract_repository_data, ExtractOptions, GitEngineError};
use report_engine::build_wrapped_report;
use repository_discovery::{
    deduplicate_repositories, discover_repositories, inspect_repository, validate_repository,
};
use serde::Serialize;
use shared_models::{
    AnalysisConfig, AnalysisProgress, BatchExportRequest, CloneProgress, ExportRequest,
    ExportResult, OnlineImportRequest, OnlineImportResult, ReportSummary, RepositoryInfo,
    RepositoryValidationResult, UserPreferences, WrappedReport,
};
use std::path::Path;
use tauri::{AppHandle, Emitter, State};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub tagline: String,
    pub os: String,
    pub arch: String,
}

#[tauri::command]
pub fn get_app_info() -> AppInfo {
    AppInfo {
        name: "Git Wrapped".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        tagline: "Your year in code.".to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command]
pub fn get_preferences(state: State<'_, AppState>) -> Result<UserPreferences, String> {
    state.db.get_preferences().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_preferences(state: State<'_, AppState>, prefs: UserPreferences) -> Result<(), String> {
    state.db.save_preferences(&prefs).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_repositories(state: State<'_, AppState>) -> Result<Vec<RepositoryInfo>, String> {
    state.db.list_repositories().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn add_repositories(
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> Result<Vec<RepositoryInfo>, String> {
    let mut added = Vec::new();
    for p in paths {
        let info = inspect_repository(Path::new(&p));
        if info.is_valid {
            state
                .db
                .upsert_repository(&info)
                .map_err(|e| e.to_string())?;
        }
        added.push(info);
    }
    Ok(deduplicate_repositories(added))
}

#[tauri::command]
pub fn scan_folder_for_repositories(
    folder_path: String,
    max_depth: Option<usize>,
) -> Result<Vec<RepositoryInfo>, String> {
    let path = Path::new(&folder_path);
    if !path.exists() {
        return Err(format!("Folder does not exist: {}", folder_path));
    }
    Ok(discover_repositories(path, max_depth.unwrap_or(4)))
}

#[tauri::command]
pub fn validate_repository_path(path: String) -> RepositoryValidationResult {
    validate_repository(Path::new(&path))
}

#[tauri::command]
pub fn update_repository_flags(
    state: State<'_, AppState>,
    path: String,
    excluded: bool,
    selected: bool,
) -> Result<Option<RepositoryInfo>, String> {
    state
        .db
        .update_repository_flags(&path, excluded, selected)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn refresh_repository(
    state: State<'_, AppState>,
    path: String,
) -> Result<RepositoryInfo, String> {
    if path.starts_with("http://") || path.starts_with("https://") {
        if let Ok(existing) = state.db.list_repositories() {
            if let Some(prev) = existing
                .into_iter()
                .find(|r| r.path.eq_ignore_ascii_case(&path))
            {
                return Ok(prev);
            }
        }
        return Err("Online repository not found in local registry.".to_string());
    }
    let mut info = inspect_repository(Path::new(&path));
    if let Ok(existing) = state.db.list_repositories() {
        if let Some(prev) = existing
            .iter()
            .find(|r| r.path.eq_ignore_ascii_case(&info.path))
        {
            info.id = prev.id.clone();
            info.excluded = prev.excluded;
            info.selected = prev.selected;
            info.last_analyzed_at = prev.last_analyzed_at.clone();
        }
    }
    state
        .db
        .upsert_repository(&info)
        .map_err(|e| e.to_string())?;
    Ok(info)
}

#[tauri::command]
pub fn remove_repository(state: State<'_, AppState>, path: String) -> Result<(), String> {
    state.db.remove_repository(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn start_analysis(
    app: AppHandle,
    state: State<'_, AppState>,
    config: AnalysisConfig,
) -> Result<WrappedReport, String> {
    if config.repo_paths.is_empty() {
        return Err("Please select at least one repository to analyze.".to_string());
    }

    let job_id = uuid::Uuid::new_v4().to_string();
    let cancel_flag = state.register_job(&job_id);
    let db = state.db.clone();
    let app_clone = app.clone();
    let job_id_clone = job_id.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let total = config.repo_paths.len();
        let min_ts = chrono::NaiveDate::from_ymd_opt(config.year - 1, 1, 1)
            .and_then(|d| d.and_hms_opt(0, 0, 0))
            .map(|dt| dt.and_utc().timestamp() - 86_400);
        let max_ts = chrono::NaiveDate::from_ymd_opt(config.year, 12, 31)
            .and_then(|d| d.and_hms_opt(23, 59, 59))
            .map(|dt| dt.and_utc().timestamp() + 86_400);

        let opts = ExtractOptions {
            min_timestamp: min_ts,
            max_timestamp: max_ts,
            max_commits: None,
            include_diffs: true,
            cancel_flag: Some(cancel_flag.clone()),
        };

        let mut local_raws = Vec::new();
        let mut remote_raws = Vec::new();

        for (idx, repo_path) in config.repo_paths.iter().enumerate() {
            let base_pct = (idx as f64 / total as f64) * 85.0;
            let is_remote = repo_path.starts_with("http://") || repo_path.starts_with("https://");
            let name = if is_remote {
                repo_name_from_url(repo_path)
            } else {
                repository_discovery::repo_name_from_path(Path::new(repo_path))
            };

            let _ = app_clone.emit(
                ANALYSIS_PROGRESS_EVENT,
                AnalysisProgress {
                    job_id: job_id_clone.clone(),
                    stage: "scanning".to_string(),
                    repo_name: name.clone(),
                    repo_index: idx + 1,
                    total_repos: total,
                    commits_processed: 0,
                    message: format!("Scanning {} ({}/{})", name, idx + 1, total),
                    percent: base_pct,
                    cancelled: false,
                },
            );

            if is_remote {
                if let Ok(Some(cached)) = db.get_remote_raw_data(repo_path, config.year) {
                    remote_raws.push(cached);
                } else if let Ok((fetched, _)) = fetch_github_repository_data(
                    repo_path,
                    config.year,
                    None,
                    10,
                    Some(cancel_flag.clone()),
                ) {
                    let _ = db.save_remote_raw_data(repo_path, config.year, &fetched);
                    remote_raws.push(fetched);
                }
                continue;
            }

            match extract_repository_data(Path::new(repo_path), &opts, |count, rname| {
                let _ = app_clone.emit(
                    ANALYSIS_PROGRESS_EVENT,
                    AnalysisProgress {
                        job_id: job_id_clone.clone(),
                        stage: "reading".to_string(),
                        repo_name: rname.to_string(),
                        repo_index: idx + 1,
                        total_repos: total,
                        commits_processed: count,
                        message: format!("Reading commits in {} ({} scanned)", rname, count),
                        percent: (base_pct + (85.0 / total as f64) * 0.6).min(88.0),
                        cancelled: false,
                    },
                );
            }) {
                Ok(data) => local_raws.push(data),
                Err(GitEngineError::Cancelled) => {
                    let _ = app_clone.emit(
                        ANALYSIS_PROGRESS_EVENT,
                        AnalysisProgress {
                            job_id: job_id_clone.clone(),
                            stage: "cancelled".to_string(),
                            repo_name: name,
                            repo_index: idx + 1,
                            total_repos: total,
                            commits_processed: 0,
                            message: "Analysis cancelled.".to_string(),
                            percent: 0.0,
                            cancelled: true,
                        },
                    );
                    return Err("Analysis was cancelled.".to_string());
                }
                Err(err) => {
                    return Err(format!("Failed to analyze '{}': {}", name, err));
                }
            }
        }

        let _ = app_clone.emit(
            ANALYSIS_PROGRESS_EVENT,
            AnalysisProgress {
                job_id: job_id_clone.clone(),
                stage: "computing".to_string(),
                repo_name: String::new(),
                repo_index: total,
                total_repos: total,
                commits_processed: 0,
                message: "Unifying local & online repositories...".to_string(),
                percent: 92.0,
                cancelled: false,
            },
        );

        let (unified_repos, _coverage) = unify_repositories(
            local_raws,
            remote_raws,
            config.year,
            config.timezone_offset_minutes,
        );

        let report = build_wrapped_report(
            &unified_repos,
            config.year,
            config.timezone_offset_minutes,
            &config.timezone_label,
            config.include_merges,
            config.author_filter.as_deref(),
            config.compare_previous_year,
        );

        db.save_report(&report).map_err(|e| e.to_string())?;
        let _ = db.mark_repositories_analyzed(&config.repo_paths);

        let _ = app_clone.emit(
            ANALYSIS_PROGRESS_EVENT,
            AnalysisProgress {
                job_id: job_id_clone,
                stage: "complete".to_string(),
                repo_name: String::new(),
                repo_index: total,
                total_repos: total,
                commits_processed: report.analytics.general.total_commits,
                message: "Report ready!".to_string(),
                percent: 100.0,
                cancelled: false,
            },
        );

        Ok(report)
    })
    .await
    .map_err(|e| format!("Background task error: {}", e))?;

    state.finish_job(&job_id);
    result
}

#[tauri::command]
pub fn cancel_analysis(state: State<'_, AppState>, job_id: String) -> bool {
    state.cancel_job(&job_id)
}

#[tauri::command]
pub fn list_report_history(state: State<'_, AppState>) -> Result<Vec<ReportSummary>, String> {
    state.db.list_report_history().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_report(state: State<'_, AppState>, id: String) -> Result<Option<WrappedReport>, String> {
    state.db.get_report(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_latest_report(state: State<'_, AppState>) -> Result<Option<WrappedReport>, String> {
    state.db.get_latest_report().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_report(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_report(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn export_wrapped_report(
    state: State<'_, AppState>,
    request: ExportRequest,
) -> Result<ExportResult, String> {
    let report = match &request.report_id {
        Some(id) => state.db.get_report(id).map_err(|e| e.to_string())?,
        None => state.db.get_latest_report().map_err(|e| e.to_string())?,
    }
    .ok_or_else(|| "No report found to export.".to_string())?;

    export_report(&report, &request).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn export_batch_zip_command(request: BatchExportRequest) -> Result<ExportResult, String> {
    export_batch_zip(&request).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn import_online_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    request: OnlineImportRequest,
) -> Result<OnlineImportResult, String> {
    let job_id = uuid::Uuid::new_v4().to_string();
    let cancel_flag = state.register_job(&job_id);
    let db = state.db.clone();
    let app_clone = app.clone();
    let job_id_clone = job_id.clone();

    let is_temporary = request.destination_dir.is_none();
    let dest_parent = match &request.destination_dir {
        Some(dir) if !dir.trim().is_empty() => std::path::PathBuf::from(dir.trim()),
        _ => std::env::temp_dir().join("git-wrapped-imports"),
    };

    let url = request.url.clone();
    let repo_name = repo_name_from_url(&url);

    let result = tauri::async_runtime::spawn_blocking(move || {
        let _ = app_clone.emit(
            "clone://progress",
            CloneProgress {
                job_id: job_id_clone.clone(),
                url: url.clone(),
                repo_name: repo_name.clone(),
                stage: "cloning".to_string(),
                message: format!("Cloning {} (read-only, hooks disabled)...", repo_name),
                percent: 25.0,
                cancelled: false,
            },
        );

        let local_path = clone_repository_safe(&url, &dest_parent, Some(cancel_flag))
            .map_err(|e| e.to_string())?;

        let _ = app_clone.emit(
            "clone://progress",
            CloneProgress {
                job_id: job_id_clone.clone(),
                url: url.clone(),
                repo_name: repo_name.clone(),
                stage: "inspecting".to_string(),
                message: format!("Inspecting {}...", repo_name),
                percent: 85.0,
                cancelled: false,
            },
        );

        let info = inspect_repository(&local_path);
        if info.is_valid {
            db.upsert_repository(&info).map_err(|e| e.to_string())?;
        }

        let _ = app_clone.emit(
            "clone://progress",
            CloneProgress {
                job_id: job_id_clone,
                url: url.clone(),
                repo_name: repo_name.clone(),
                stage: "complete".to_string(),
                message: format!("Imported {} successfully!", repo_name),
                percent: 100.0,
                cancelled: false,
            },
        );

        Ok(OnlineImportResult {
            local_path: local_path.to_string_lossy().to_string(),
            repo_info: info,
            is_temporary,
            source_url: url,
        })
    })
    .await
    .map_err(|e| format!("Clone task error: {}", e))?;

    state.finish_job(&job_id);
    result
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteAnalysisResponse {
    pub report: WrappedReport,
    pub diagnostics: RemoteDiagnostics,
}

#[tauri::command]
pub async fn analyze_remote_github(
    state: State<'_, AppState>,
    url: String,
    year: i32,
    token: Option<String>,
    timezone_offset_minutes: i32,
    timezone_label: String,
    include_merges: bool,
) -> Result<RemoteAnalysisResponse, String> {
    let job_id = uuid::Uuid::new_v4().to_string();
    let cancel_flag = state.register_job(&job_id);
    let db = state.db.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let (raw, diagnostics) = fetch_github_repository_data(
            &url,
            year,
            token.as_deref(),
            10,
            Some(cancel_flag.clone()),
        )
        .map_err(|e| e.to_string())?;

        // Persist online repository record + raw commit data in SQLite so it is never lost
        let now = chrono::Utc::now().to_rfc3339();
        let last_commit_at = raw
            .commits
            .iter()
            .map(|c| c.author_timestamp)
            .max()
            .and_then(|ts| chrono::DateTime::from_timestamp(ts, 0).map(|dt| dt.to_rfc3339()));

        let info = RepositoryInfo {
            id: uuid::Uuid::new_v4().to_string(),
            name: raw.name.clone(),
            path: raw.path.clone(),
            is_valid: true,
            is_empty: raw.is_empty,
            is_shallow: false,
            is_bare: false,
            excluded: false,
            selected: true,
            default_branch: raw.default_branch.clone(),
            head_commit: raw.commits.first().map(|c| c.short_hash.clone()),
            commit_count_estimate: Some(diagnostics.unique_commits as u64),
            remote_url: Some(raw.path.clone()),
            last_commit_at,
            last_analyzed_at: Some(now),
            validation_error: None,
        };
        let _ = db.upsert_repository(&info);
        let _ = db.save_remote_raw_data(&raw.path, year, &raw);

        // Rebuild unified report across ALL currently selected repos (local + previously saved online!)
        let min_ts = chrono::NaiveDate::from_ymd_opt(year - 1, 1, 1)
            .and_then(|d| d.and_hms_opt(0, 0, 0))
            .map(|dt| dt.and_utc().timestamp() - 86_400);
        let max_ts = chrono::NaiveDate::from_ymd_opt(year, 12, 31)
            .and_then(|d| d.and_hms_opt(23, 59, 59))
            .map(|dt| dt.and_utc().timestamp() + 86_400);
        let opts = ExtractOptions {
            min_timestamp: min_ts,
            max_timestamp: max_ts,
            max_commits: None,
            include_diffs: true,
            cancel_flag: Some(cancel_flag),
        };

        let mut local_raws = Vec::new();
        let mut remote_raws = vec![raw];

        if let Ok(all_repos) = db.list_repositories() {
            for r in all_repos {
                if !r.is_valid || !r.selected || r.excluded {
                    continue;
                }
                if r.path.eq_ignore_ascii_case(&info.path) {
                    continue;
                }
                if r.path.starts_with("http://") || r.path.starts_with("https://") {
                    if let Ok(Some(cached)) = db.get_remote_raw_data(&r.path, year) {
                        remote_raws.push(cached);
                    }
                } else if let Ok(data) =
                    extract_repository_data(Path::new(&r.path), &opts, |_, _| {})
                {
                    local_raws.push(data);
                }
            }
        }

        let (unified_repos, _coverage) =
            unify_repositories(local_raws, remote_raws, year, timezone_offset_minutes);

        let report = build_wrapped_report(
            &unified_repos,
            year,
            timezone_offset_minutes,
            &timezone_label,
            include_merges,
            None,
            true,
        );
        let _ = db.save_report(&report);
        Ok(RemoteAnalysisResponse {
            report,
            diagnostics,
        })
    })
    .await
    .map_err(|e| format!("Background task error: {}", e))?;

    state.finish_job(&job_id);
    result
}

#[tauri::command]
pub async fn discover_github_profile(
    username_or_url: String,
    token: Option<String>,
) -> Result<Vec<ProfileRepoSummary>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        fetch_github_profile_repos(&username_or_url, token.as_deref()).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| format!("Profile discovery task error: {}", e))?
}

#[tauri::command]
pub async fn analyze_remote_github_batch(
    state: State<'_, AppState>,
    urls: Vec<String>,
    year: i32,
    token: Option<String>,
    timezone_offset_minutes: i32,
    timezone_label: String,
    include_merges: bool,
) -> Result<RemoteAnalysisResponse, String> {
    if urls.is_empty() {
        return Err("Select at least one repository to import.".to_string());
    }

    let job_id = uuid::Uuid::new_v4().to_string();
    let cancel_flag = state.register_job(&job_id);
    let db = state.db.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let mut newly_fetched = Vec::new();
        let mut last_diag = RemoteDiagnostics::default();
        let mut total_retrieved = 0usize;
        let mut total_pages = 0usize;
        let mut total_unique = 0usize;
        let mut newly_paths = Vec::new();

        for url in &urls {
            let (raw, diag) = fetch_github_repository_data(
                url,
                year,
                token.as_deref(),
                10,
                Some(cancel_flag.clone()),
            )
            .map_err(|e| e.to_string())?;

            let now = chrono::Utc::now().to_rfc3339();
            let last_commit_at = raw
                .commits
                .iter()
                .map(|c| c.author_timestamp)
                .max()
                .and_then(|ts| chrono::DateTime::from_timestamp(ts, 0).map(|dt| dt.to_rfc3339()));

            let info = RepositoryInfo {
                id: uuid::Uuid::new_v4().to_string(),
                name: raw.name.clone(),
                path: raw.path.clone(),
                is_valid: true,
                is_empty: raw.is_empty,
                is_shallow: false,
                is_bare: false,
                excluded: false,
                selected: true,
                default_branch: raw.default_branch.clone(),
                head_commit: raw.commits.first().map(|c| c.short_hash.clone()),
                commit_count_estimate: Some(diag.unique_commits as u64),
                remote_url: Some(raw.path.clone()),
                last_commit_at,
                last_analyzed_at: Some(now),
                validation_error: None,
            };
            let _ = db.upsert_repository(&info);
            let _ = db.save_remote_raw_data(&raw.path, year, &raw);
            newly_paths.push(raw.path.to_lowercase());
            total_retrieved += diag.commits_retrieved;
            total_pages += diag.pages_fetched;
            total_unique += diag.unique_commits;
            last_diag = diag;
            newly_fetched.push(raw);
        }

        last_diag.pages_fetched = total_pages;
        last_diag.commits_retrieved = total_retrieved;
        last_diag.unique_commits = total_unique;

        // Combine with ALL previously saved selected local & online repositories
        let min_ts = chrono::NaiveDate::from_ymd_opt(year - 1, 1, 1)
            .and_then(|d| d.and_hms_opt(0, 0, 0))
            .map(|dt| dt.and_utc().timestamp() - 86_400);
        let max_ts = chrono::NaiveDate::from_ymd_opt(year, 12, 31)
            .and_then(|d| d.and_hms_opt(23, 59, 59))
            .map(|dt| dt.and_utc().timestamp() + 86_400);
        let opts = ExtractOptions {
            min_timestamp: min_ts,
            max_timestamp: max_ts,
            max_commits: None,
            include_diffs: true,
            cancel_flag: Some(cancel_flag),
        };

        let mut local_raws = Vec::new();
        let mut remote_raws = newly_fetched;

        if let Ok(all_repos) = db.list_repositories() {
            for r in all_repos {
                if !r.is_valid || !r.selected || r.excluded {
                    continue;
                }
                if newly_paths.contains(&r.path.to_lowercase()) {
                    continue;
                }
                if r.path.starts_with("http://") || r.path.starts_with("https://") {
                    if let Ok(Some(cached)) = db.get_remote_raw_data(&r.path, year) {
                        remote_raws.push(cached);
                    }
                } else if let Ok(data) =
                    extract_repository_data(Path::new(&r.path), &opts, |_, _| {})
                {
                    local_raws.push(data);
                }
            }
        }

        let (unified_repos, _coverage) =
            unify_repositories(local_raws, remote_raws, year, timezone_offset_minutes);

        let report = build_wrapped_report(
            &unified_repos,
            year,
            timezone_offset_minutes,
            &timezone_label,
            include_merges,
            None,
            true,
        );
        let _ = db.save_report(&report);
        Ok(RemoteAnalysisResponse {
            report,
            diagnostics: last_diag,
        })
    })
    .await
    .map_err(|e| format!("Batch remote task error: {}", e))?;

    state.finish_job(&job_id);
    result
}

#[tauri::command]
pub fn delete_imported_directory(state: State<'_, AppState>, path: String) -> Result<(), String> {
    let target = Path::new(&path);
    let temp_root = std::env::temp_dir().join("git-wrapped-imports");
    // Safety: remove from DB always, and only delete files from disk if inside managed temp root
    let _ = state.db.remove_repository(&path);
    if target.exists() && target.starts_with(&temp_root) {
        std::fs::remove_dir_all(target).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn clear_application_data(state: State<'_, AppState>) -> Result<(), String> {
    state.db.clear_all_data().map_err(|e| e.to_string())
}
