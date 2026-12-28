pub mod languages;
pub mod unified;

use chrono::{DateTime, Datelike, FixedOffset, IsoWeek, NaiveDate, Timelike};
use languages::detect_language;
use shared_models::{
    ActivityStats, AnalyticsResult, CommitHighlight, ContributorStat, DailyActivity, DirectoryStat,
    FileExtensionStat, FileStat, GeneralStats, LanguageStat, NamedCount, RawCommit,
    RawRepositoryData, RepositoryStats, StreakInfo,
};
use std::collections::{BTreeMap, HashMap, HashSet};

const MONTH_NAMES: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const WEEKDAY_NAMES: [&str; 7] = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

/// Compute complete analytics for a target reporting year from raw extracted repository data.
///
/// Key rules:
/// - Uses commit author timestamps converted into `timezone_offset_minutes`.
/// - Deduplicates identical commit hashes across repositories.
/// - Respects `include_merges` toggle.
/// - Never equates commits with hours worked.
pub fn compute_analytics(
    repos: &[RawRepositoryData],
    year: i32,
    timezone_offset_minutes: i32,
    timezone_label: &str,
    include_merges: bool,
    author_filter: Option<&str>,
) -> AnalyticsResult {
    let offset = FixedOffset::east_opt(timezone_offset_minutes * 60)
        .unwrap_or_else(|| FixedOffset::east_opt(0).unwrap());

    let mut warnings = Vec::new();
    let mut notes = vec![
        "Activity times are derived strictly from commit author timestamps converted to your configured timezone. They do not measure hours worked.".to_string(),
        "Language line counts are estimates based on file extension/filename mapping; generated, vendored, lock, and binary files are excluded.".to_string(),
    ];

    for r in repos {
        warnings.extend(r.warnings.clone());
    }

    let filter_lower = author_filter
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());

    let mut seen_hashes = HashSet::new();
    let mut duplicate_skipped = 0u64;
    let mut merge_commits_seen = 0u64;

    // Filtered, deduplicated commits belonging to `year` in user's timezone
    let mut commits: Vec<(&RawCommit, DateTime<FixedOffset>)> = Vec::new();
    let mut repo_commit_map: HashMap<String, Vec<(&RawCommit, DateTime<FixedOffset>)>> =
        HashMap::new();

    for repo in repos {
        for commit in &repo.commits {
            let dt = match DateTime::from_timestamp(commit.author_timestamp, 0) {
                Some(utc) => utc.with_timezone(&offset),
                None => continue,
            };

            if dt.year() != year {
                continue;
            }

            if let Some(ref f) = filter_lower {
                let name_match = commit.author_name.to_lowercase().contains(f);
                let email_match = commit.author_email.to_lowercase().contains(f);
                if !name_match && !email_match {
                    continue;
                }
            }

            if commit.is_merge {
                merge_commits_seen += 1;
                if !include_merges {
                    continue;
                }
            }

            if !seen_hashes.insert(commit.hash.clone()) {
                duplicate_skipped += 1;
                continue;
            }

            commits.push((commit, dt));
            repo_commit_map
                .entry(commit.repo_path.clone())
                .or_default()
                .push((commit, dt));
        }
    }

    if duplicate_skipped > 0 {
        notes.push(format!(
            "Deduplicated {} identical commit hash(es) shared across repositories.",
            duplicate_skipped
        ));
    }

    if !include_merges && merge_commits_seen > 0 {
        notes.push(format!(
            "Excluded {} merge commit(s) per your settings.",
            merge_commits_seen
        ));
    }

    // Sort chronologically ascending
    commits.sort_by_key(|(_, dt)| dt.timestamp());

    let total_commits = commits.len() as u64;

    // Accumulators
    let mut daily_map: BTreeMap<NaiveDate, (u64, u64, u64)> = BTreeMap::new();
    let mut weekly_map: BTreeMap<u32, (u64, u64, u64)> = BTreeMap::new();
    let mut monthly = [(0u64, 0u64, 0u64); 12];
    let mut weekdays = [(0u64, 0u64, 0u64); 7];
    let mut hours = [(0u64, 0u64, 0u64); 24];

    let mut total_additions = 0u64;
    let mut total_deletions = 0u64;
    let mut unique_files_modified = HashSet::new();
    let mut contributors_map: HashMap<String, (String, String, u64, u64, u64, HashSet<NaiveDate>)> =
        HashMap::new();
    let mut file_map: HashMap<(String, String), (u64, u64, u64, Option<String>)> = HashMap::new();
    let mut dir_map: HashMap<String, (u64, u64, u64)> = HashMap::new();
    let mut ext_map: HashMap<String, (HashSet<String>, u64, u64, u64)> = HashMap::new();
    let mut lang_map: HashMap<
        String,
        (
            &'static str,
            bool,
            HashSet<String>,
            u64,
            u64,
            u64,
            [u64; 12],
        ),
    > = HashMap::new();

    let mut weekend_commits = 0u64;
    let mut night_commits = 0u64;
    let mut early_morning_commits = 0u64;

    let mut active_weeks_set: HashSet<IsoWeek> = HashSet::new();
    let mut active_months_set: HashSet<u32> = HashSet::new();

    let mut first_commit: Option<CommitHighlight> = None;
    let mut last_commit: Option<CommitHighlight> = None;
    let mut largest_commit: Option<CommitHighlight> = None;

    for (commit, dt) in &commits {
        let date = dt.date_naive();
        let month_idx = (dt.month() - 1) as usize;
        let weekday_idx = dt.weekday().num_days_from_monday() as usize;
        let hour_idx = dt.hour() as usize;
        let iso_week = dt.iso_week();

        active_weeks_set.insert(iso_week);
        active_months_set.insert(dt.month());

        total_additions += commit.additions;
        total_deletions += commit.deletions;

        let d = daily_map.entry(date).or_insert((0, 0, 0));
        d.0 += 1;
        d.1 += commit.additions;
        d.2 += commit.deletions;

        let w = weekly_map.entry(iso_week.week()).or_insert((0, 0, 0));
        w.0 += 1;
        w.1 += commit.additions;
        w.2 += commit.deletions;

        monthly[month_idx].0 += 1;
        monthly[month_idx].1 += commit.additions;
        monthly[month_idx].2 += commit.deletions;

        weekdays[weekday_idx].0 += 1;
        weekdays[weekday_idx].1 += commit.additions;
        weekdays[weekday_idx].2 += commit.deletions;

        hours[hour_idx].0 += 1;
        hours[hour_idx].1 += commit.additions;
        hours[hour_idx].2 += commit.deletions;

        if weekday_idx >= 5 {
            weekend_commits += 1;
        }
        // Night Owl: 22:00 - 04:59
        if hour_idx >= 22 || hour_idx < 5 {
            night_commits += 1;
        }
        // Early Bird: 05:00 - 08:59
        if (5..9).contains(&hour_idx) {
            early_morning_commits += 1;
        }

        let contrib_key = if !commit.author_email.is_empty() {
            commit.author_email.to_lowercase()
        } else {
            commit.author_name.to_lowercase()
        };
        let contrib = contributors_map.entry(contrib_key).or_insert_with(|| {
            (
                commit.author_name.clone(),
                commit.author_email.clone(),
                0,
                0,
                0,
                HashSet::new(),
            )
        });
        contrib.2 += 1;
        contrib.3 += commit.additions;
        contrib.4 += commit.deletions;
        contrib.5.insert(date);

        let mut langs_in_commit = HashSet::new();
        let mut dirs_in_commit = HashSet::new();

        for file in &commit.files {
            if file.path.is_empty() {
                continue;
            }
            unique_files_modified.insert(format!("{}:{}", commit.repo_name, file.path));

            let detected = detect_language(&file.path);
            let lang_name = detected.as_ref().map(|l| l.name.to_string());

            let f_entry = file_map
                .entry((commit.repo_name.clone(), file.path.clone()))
                .or_insert((0, 0, 0, lang_name));
            f_entry.0 += 1;
            f_entry.1 += file.additions;
            f_entry.2 += file.deletions;

            let dir = top_directory(&file.path);
            let dir_entry = dir_map.entry(dir.clone()).or_insert((0, 0, 0));
            if dirs_in_commit.insert(dir) {
                dir_entry.0 += 1;
            }
            dir_entry.1 += file.additions;
            dir_entry.2 += file.deletions;

            let ext_key = file_extension_label(&file.path);
            let ext_entry = ext_map
                .entry(ext_key)
                .or_insert_with(|| (HashSet::new(), 0, 0, 0));
            ext_entry
                .0
                .insert(format!("{}:{}", commit.repo_name, file.path));
            ext_entry.1 += 1;
            ext_entry.2 += file.additions;
            ext_entry.3 += file.deletions;

            if let Some(lang) = detected {
                let entry = lang_map.entry(lang.name.to_string()).or_insert_with(|| {
                    (
                        lang.color,
                        lang.is_ambiguous,
                        HashSet::new(),
                        0,
                        0,
                        0,
                        [0u64; 12],
                    )
                });
                entry
                    .2
                    .insert(format!("{}:{}", commit.repo_name, file.path));
                if !file.is_binary {
                    entry.4 += file.additions;
                    entry.5 += file.deletions;
                }
                entry.6[month_idx] += 1;
                langs_in_commit.insert(lang.name.to_string());
            }
        }

        for lang_name in langs_in_commit {
            if let Some(entry) = lang_map.get_mut(&lang_name) {
                entry.3 += 1;
            }
        }

        let highlight = CommitHighlight {
            hash: commit.hash.clone(),
            short_hash: commit.short_hash.clone(),
            repo_name: commit.repo_name.clone(),
            summary: commit.summary.clone(),
            author_name: commit.author_name.clone(),
            date: dt.format("%Y-%m-%d %H:%M").to_string(),
            additions: commit.additions,
            deletions: commit.deletions,
            files_count: commit.files.len(),
        };

        if first_commit.is_none() {
            first_commit = Some(highlight.clone());
        }
        last_commit = Some(highlight.clone());

        let current_size = commit.additions + commit.deletions;
        let replace_largest = largest_commit
            .as_ref()
            .map(|c| current_size > (c.additions + c.deletions))
            .unwrap_or(true);
        if replace_largest {
            largest_commit = Some(highlight);
        }
    }

    let active_days = daily_map.len() as u64;
    let active_weeks = active_weeks_set.len() as u64;
    let active_months = active_months_set.len() as u64;

    // Build full 365/366 daily activity calendar for heatmap
    let daily = build_daily_calendar(year, &daily_map);
    let most_active_day = daily
        .iter()
        .filter(|d| d.commits > 0)
        .max_by_key(|d| d.commits)
        .cloned();

    let (longest_streak, current_streak) = compute_streaks(&daily_map);

    let weekly: Vec<NamedCount> = weekly_map
        .into_iter()
        .map(|(week, (c, a, d))| NamedCount {
            label: format!("W{:02}", week),
            commits: c,
            additions: a,
            deletions: d,
            percentage: pct(c, total_commits),
        })
        .collect();

    let monthly_counts: Vec<NamedCount> = monthly
        .iter()
        .enumerate()
        .map(|(i, &(c, a, d))| NamedCount {
            label: MONTH_NAMES[i].to_string(),
            commits: c,
            additions: a,
            deletions: d,
            percentage: pct(c, total_commits),
        })
        .collect();

    let most_active_month = monthly_counts
        .iter()
        .filter(|m| m.commits > 0)
        .max_by_key(|m| m.commits)
        .cloned();

    let weekday_distribution: Vec<NamedCount> = weekdays
        .iter()
        .enumerate()
        .map(|(i, &(c, a, d))| NamedCount {
            label: WEEKDAY_NAMES[i].to_string(),
            commits: c,
            additions: a,
            deletions: d,
            percentage: pct(c, total_commits),
        })
        .collect();

    let most_active_weekday = weekday_distribution
        .iter()
        .filter(|w| w.commits > 0)
        .max_by_key(|w| w.commits)
        .cloned();

    let hour_distribution: Vec<NamedCount> = hours
        .iter()
        .enumerate()
        .map(|(h, &(c, a, d))| NamedCount {
            label: format!("{:02}:00", h),
            commits: c,
            additions: a,
            deletions: d,
            percentage: pct(c, total_commits),
        })
        .collect();

    let most_active_hour = hour_distribution
        .iter()
        .filter(|h| h.commits > 0)
        .max_by_key(|h| h.commits)
        .cloned();

    // Repository stats
    let mut repositories: Vec<RepositoryStats> = repos
        .iter()
        .map(|repo| {
            let r_commits = repo_commit_map.get(&repo.path);
            let mut r_count = 0u64;
            let mut r_add = 0u64;
            let mut r_del = 0u64;
            let mut r_files = HashSet::new();
            let mut r_contribs = HashSet::new();
            let mut r_days = HashSet::new();
            let mut r_monthly = [0u64; 12];
            let mut r_lang_counts: HashMap<String, u64> = HashMap::new();
            let mut first_d: Option<String> = None;
            let mut last_d: Option<String> = None;

            if let Some(list) = r_commits {
                for (c, dt) in list {
                    r_count += 1;
                    r_add += c.additions;
                    r_del += c.deletions;
                    let ds = dt.format("%Y-%m-%d").to_string();
                    if first_d.as_ref().map(|f| &ds < f).unwrap_or(true) {
                        first_d = Some(ds.clone());
                    }
                    if last_d.as_ref().map(|l| &ds > l).unwrap_or(true) {
                        last_d = Some(ds.clone());
                    }
                    r_days.insert(ds);
                    r_monthly[(dt.month() - 1) as usize] += 1;
                    r_contribs.insert(if !c.author_email.is_empty() {
                        c.author_email.to_lowercase()
                    } else {
                        c.author_name.to_lowercase()
                    });
                    for f in &c.files {
                        r_files.insert(f.path.clone());
                        if let Some(l) = detect_language(&f.path) {
                            *r_lang_counts.entry(l.name.to_string()).or_insert(0) += 1;
                        }
                    }
                }
            }

            let top_language = r_lang_counts
                .into_iter()
                .max_by_key(|(_, n)| *n)
                .map(|(l, _)| l);

            let monthly_commits = r_monthly
                .iter()
                .enumerate()
                .map(|(i, &c)| NamedCount {
                    label: MONTH_NAMES[i][..3].to_string(),
                    commits: c,
                    additions: 0,
                    deletions: 0,
                    percentage: pct(c, r_count),
                })
                .collect();

            RepositoryStats {
                name: repo.name.clone(),
                path: repo.path.clone(),
                commits: r_count,
                additions: r_add,
                deletions: r_del,
                files_modified: r_files.len() as u64,
                contributors: r_contribs.len(),
                percentage: pct(r_count, total_commits),
                first_commit_date: first_d,
                last_commit_date: last_d,
                active_days: r_days.len() as u64,
                is_shallow: repo.is_shallow,
                monthly_commits,
                top_language,
            }
        })
        .collect();

    repositories.sort_by(|a, b| b.commits.cmp(&a.commits));
    let most_active_repository = repositories.iter().find(|r| r.commits > 0).cloned();

    // Top files
    let mut top_files: Vec<FileStat> = file_map
        .into_iter()
        .map(
            |((repo_name, path), (commits, additions, deletions, language))| FileStat {
                path,
                repo_name,
                commits,
                additions,
                deletions,
                language,
            },
        )
        .collect();
    top_files.sort_by(|a, b| {
        b.commits
            .cmp(&a.commits)
            .then_with(|| (b.additions + b.deletions).cmp(&(a.additions + a.deletions)))
    });
    top_files.truncate(20);

    // Top directories
    let mut top_directories: Vec<DirectoryStat> = dir_map
        .into_iter()
        .map(
            |(directory, (commits, additions, deletions))| DirectoryStat {
                directory,
                commits,
                additions,
                deletions,
                percentage: pct(commits, total_commits),
            },
        )
        .collect();
    top_directories.sort_by(|a, b| b.commits.cmp(&a.commits));
    top_directories.truncate(12);

    // Top file extensions
    let total_ext_touches: u64 = ext_map.values().map(|v| v.1).sum();
    let mut top_extensions: Vec<FileExtensionStat> = ext_map
        .into_iter()
        .map(
            |(extension, (files, commits, additions, deletions))| FileExtensionStat {
                extension,
                files_touched: files.len() as u64,
                commits,
                additions,
                deletions,
                percentage: pct(commits, total_ext_touches),
            },
        )
        .collect();
    top_extensions.sort_by(|a, b| {
        b.commits
            .cmp(&a.commits)
            .then_with(|| b.additions.cmp(&a.additions))
    });
    top_extensions.truncate(15);

    // Language stats
    let total_lang_add: u64 = lang_map.values().map(|v| v.4).sum();
    let total_lang_touches: u64 = lang_map.values().map(|v| v.3).sum();
    let mut languages: Vec<LanguageStat> = lang_map
        .into_iter()
        .map(
            |(
                language,
                (color, is_ambiguous, files, commits, additions, deletions, monthly_arr),
            )| {
                let percentage = if total_lang_add > 0 {
                    pct(additions, total_lang_add)
                } else {
                    pct(commits, total_lang_touches)
                };
                LanguageStat {
                    language,
                    color: color.to_string(),
                    files_touched: files.len() as u64,
                    commits,
                    additions,
                    deletions,
                    percentage,
                    is_estimate: is_ambiguous || total_lang_add == 0,
                    monthly: monthly_arr.to_vec(),
                }
            },
        )
        .collect();
    languages.sort_by(|a, b| {
        b.percentage
            .partial_cmp(&a.percentage)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| b.commits.cmp(&a.commits))
    });

    // Contributors
    let mut contributors: Vec<ContributorStat> = contributors_map
        .into_values()
        .map(
            |(name, email, commits, additions, deletions, days)| ContributorStat {
                name,
                email,
                commits,
                additions,
                deletions,
                active_days: days.len() as u64,
                percentage: pct(commits, total_commits),
            },
        )
        .collect();
    contributors.sort_by(|a, b| b.commits.cmp(&a.commits));

    let avg_commits = if active_days > 0 {
        round1(total_commits as f64 / active_days as f64)
    } else {
        0.0
    };
    let avg_lines = if total_commits > 0 {
        round1((total_additions + total_deletions) as f64 / total_commits as f64)
    } else {
        0.0
    };

    let general = GeneralStats {
        total_commits,
        unique_commits: total_commits,
        merge_commits: merge_commits_seen,
        duplicate_commits_skipped: duplicate_skipped,
        active_days,
        active_weeks,
        active_months,
        total_repositories: repos.len(),
        total_contributors: contributors.len(),
        total_files_modified: unique_files_modified.len() as u64,
        total_additions,
        total_deletions,
        net_line_changes: total_additions as i64 - total_deletions as i64,
        average_commits_per_active_day: avg_commits,
        average_lines_per_commit: avg_lines,
    };

    let activity = ActivityStats {
        daily,
        weekly,
        monthly: monthly_counts,
        weekday_distribution,
        hour_distribution,
        most_active_day,
        most_active_month,
        most_active_weekday,
        most_active_hour,
        longest_streak,
        current_streak,
        weekend_commits,
        night_commits,
        early_morning_commits,
        late_night_percentage: pct(night_commits, total_commits),
        weekend_percentage: pct(weekend_commits, total_commits),
        timestamp_note: format!("Based on commit author timestamps in {}.", timezone_label),
    };

    AnalyticsResult {
        year,
        timezone_label: timezone_label.to_string(),
        include_merges,
        general,
        activity,
        repositories,
        most_active_repository,
        top_files,
        top_directories,
        top_extensions,
        languages,
        contributors,
        first_commit,
        last_commit,
        largest_commit,
        warnings,
        notes,
    }
}

fn build_daily_calendar(
    year: i32,
    map: &BTreeMap<NaiveDate, (u64, u64, u64)>,
) -> Vec<DailyActivity> {
    let start = match NaiveDate::from_ymd_opt(year, 1, 1) {
        Some(d) => d,
        None => return Vec::new(),
    };
    let end = match NaiveDate::from_ymd_opt(year, 12, 31) {
        Some(d) => d,
        None => return Vec::new(),
    };

    let max_commits = map.values().map(|v| v.0).max().unwrap_or(0);
    let mut out = Vec::with_capacity(366);
    let mut cur = start;
    while cur <= end {
        let (c, a, d) = map.get(&cur).copied().unwrap_or((0, 0, 0));
        let level = if c == 0 || max_commits == 0 {
            0
        } else {
            let ratio = c as f64 / max_commits as f64;
            if ratio <= 0.25 {
                1
            } else if ratio <= 0.50 {
                2
            } else if ratio <= 0.75 {
                3
            } else {
                4
            }
        };
        out.push(DailyActivity {
            date: cur.format("%Y-%m-%d").to_string(),
            commits: c,
            additions: a,
            deletions: d,
            level,
        });
        cur = match cur.succ_opt() {
            Some(n) => n,
            None => break,
        };
    }
    out
}

fn compute_streaks(map: &BTreeMap<NaiveDate, (u64, u64, u64)>) -> (StreakInfo, StreakInfo) {
    let dates: Vec<NaiveDate> = map.keys().copied().collect();
    if dates.is_empty() {
        return (StreakInfo::default(), StreakInfo::default());
    }

    let mut best_len = 1u64;
    let mut best_start = dates[0];
    let mut best_end = dates[0];

    let mut cur_len = 1u64;
    let mut cur_start = dates[0];

    for pair in dates.windows(2) {
        let prev = pair[0];
        let next = pair[1];
        if next.signed_duration_since(prev).num_days() == 1 {
            cur_len += 1;
            if cur_len > best_len {
                best_len = cur_len;
                best_start = cur_start;
                best_end = next;
            }
        } else {
            cur_len = 1;
            cur_start = next;
        }
    }

    let last_date = *dates.last().unwrap();
    let longest = StreakInfo {
        length: best_len,
        start_date: Some(best_start.format("%Y-%m-%d").to_string()),
        end_date: Some(best_end.format("%Y-%m-%d").to_string()),
    };
    let current = StreakInfo {
        length: cur_len,
        start_date: Some(cur_start.format("%Y-%m-%d").to_string()),
        end_date: Some(last_date.format("%Y-%m-%d").to_string()),
    };

    (longest, current)
}

fn top_directory(path: &str) -> String {
    let normalized = path.replace('\\', "/");
    match normalized.split_once('/') {
        Some((first, _)) if !first.is_empty() => first.to_string(),
        _ => "(root)".to_string(),
    }
}

fn file_extension_label(path: &str) -> String {
    let normalized = path.replace('\\', "/");
    let filename = normalized.rsplit('/').next().unwrap_or(&normalized);
    if let Some((_, ext)) = filename.rsplit_once('.') {
        if !ext.is_empty() && !filename.starts_with('.') {
            return format!(".{}", ext.to_lowercase());
        }
    }
    "(no ext)".to_string()
}

fn pct(part: u64, total: u64) -> f64 {
    if total == 0 {
        0.0
    } else {
        round1((part as f64 / total as f64) * 100.0)
    }
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

#[cfg(test)]
mod tests {
    use super::*;
    use shared_models::{FileChange, FileChangeStatus};

    fn make_raw_commit(
        hash: &str,
        repo: &str,
        ts: i64,
        author: &str,
        is_merge: bool,
        file: &str,
        add: u64,
        del: u64,
    ) -> RawCommit {
        RawCommit {
            hash: hash.to_string(),
            short_hash: hash[..7.min(hash.len())].to_string(),
            repo_name: repo.to_string(),
            repo_path: format!("/repos/{}", repo),
            author_name: author.to_string(),
            author_email: format!("{}@example.com", author.to_lowercase()),
            author_timestamp: ts,
            author_tz_offset_minutes: 0,
            committer_name: author.to_string(),
            committer_email: format!("{}@example.com", author.to_lowercase()),
            committer_timestamp: ts,
            summary: format!("commit {}", hash),
            is_merge,
            parent_count: if is_merge { 2 } else { 1 },
            additions: add,
            deletions: del,
            files: vec![FileChange {
                path: file.to_string(),
                old_path: None,
                status: FileChangeStatus::Modified,
                additions: add,
                deletions: del,
                is_binary: false,
            }],
        }
    }

    #[test]
    fn computes_accurate_stats_dedup_and_streaks() {
        // 2026-01-01 10:00 UTC, 2026-01-02 23:00 UTC, 2026-01-03 06:00 UTC (Sat)
        let repo_a = RawRepositoryData {
            name: "alpha".into(),
            path: "/repos/alpha".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec!["main".into()],
            tags: vec![],
            commits: vec![
                make_raw_commit(
                    "1111111",
                    "alpha",
                    1_767_261_600,
                    "Alice",
                    false,
                    "src/main.rs",
                    20,
                    5,
                ),
                make_raw_commit(
                    "2222222",
                    "alpha",
                    1_767_394_800,
                    "Alice",
                    false,
                    "src/app.ts",
                    10,
                    2,
                ),
                make_raw_commit(
                    "3333333",
                    "alpha",
                    1_767_420_000,
                    "Bob",
                    false,
                    "src/main.rs",
                    5,
                    1,
                ),
                make_raw_commit(
                    "4444444",
                    "alpha",
                    1_767_423_600,
                    "Alice",
                    true,
                    "src/main.rs",
                    0,
                    0,
                ),
            ],
            warnings: vec![],
        };
        // Duplicate commit hash shared across repos
        let repo_b = RawRepositoryData {
            name: "beta".into(),
            path: "/repos/beta".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec!["main".into()],
            tags: vec![],
            commits: vec![make_raw_commit(
                "1111111",
                "beta",
                1_767_261_600,
                "Alice",
                false,
                "src/main.rs",
                20,
                5,
            )],
            warnings: vec![],
        };

        let res = compute_analytics(&[repo_a, repo_b], 2026, 0, "UTC", false, None);
        assert_eq!(res.general.total_commits, 3);
        assert_eq!(res.general.duplicate_commits_skipped, 1);
        assert_eq!(res.general.merge_commits, 1);
        assert_eq!(res.general.total_additions, 35);
        assert_eq!(res.general.total_deletions, 8);
        assert_eq!(res.general.net_line_changes, 27);
        assert_eq!(res.general.active_days, 3);
        assert_eq!(res.activity.longest_streak.length, 3);
        assert_eq!(res.activity.night_commits, 1);
        assert_eq!(res.activity.early_morning_commits, 1);
        assert_eq!(res.activity.weekend_commits, 1);
        assert_eq!(res.general.total_contributors, 2);
        assert_eq!(res.languages[0].language, "Rust");
    }

    #[test]
    fn includes_merge_commits_when_enabled() {
        let repo = RawRepositoryData {
            name: "alpha".into(),
            path: "/repos/alpha".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec![],
            tags: vec![],
            commits: vec![make_raw_commit(
                "aaaaaaa",
                "alpha",
                1_767_261_600,
                "Alice",
                true,
                "a.rs",
                0,
                0,
            )],
            warnings: vec![],
        };
        let excl = compute_analytics(&[repo.clone()], 2026, 0, "UTC", false, None);
        let incl = compute_analytics(&[repo], 2026, 0, "UTC", true, None);
        assert_eq!(excl.general.total_commits, 0);
        assert_eq!(incl.general.total_commits, 1);
    }

    #[test]
    fn converts_timestamps_using_configured_timezone() {
        // 2025-12-31 23:30:00 UTC -> 2026-01-01 05:00:00 IST (+330)
        let ts = 1_767_223_800;
        let repo = RawRepositoryData {
            name: "tz".into(),
            path: "/repos/tz".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec![],
            tags: vec![],
            commits: vec![make_raw_commit(
                "bbbbbbb", "tz", ts, "Dev", false, "main.rs", 1, 0,
            )],
            warnings: vec![],
        };

        let utc = compute_analytics(&[repo.clone()], 2026, 0, "UTC", false, None);
        let ist = compute_analytics(&[repo], 2026, 330, "UTC+05:30", false, None);
        assert_eq!(utc.general.total_commits, 0);
        assert_eq!(ist.general.total_commits, 1);
        assert_eq!(ist.activity.early_morning_commits, 1);
    }
}
