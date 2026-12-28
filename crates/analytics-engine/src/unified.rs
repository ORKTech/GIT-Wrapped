use chrono::{DateTime, Datelike, FixedOffset};
use serde::{Deserialize, Serialize};
use shared_models::RawRepositoryData;
use std::collections::{HashMap, HashSet};

/// Explicit provenance source for a repository in a unified annual Wrapped.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum RepositorySource {
    Local,
    Online,
    Both,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnifiedSourceCoverage {
    pub local_repositories: usize,
    pub online_repositories: usize,
    pub shared_repositories: usize,
    pub unique_repositories: usize,
    pub duplicate_repositories_merged: usize,
    pub duplicate_commits_removed: u64,
    pub total_unique_commits: u64,
    pub repo_sources: HashMap<String, RepositorySource>,
    pub returning_projects: usize,
    pub new_projects: usize,
    pub most_consistent_repository: Option<String>,
    pub average_commits_per_month: f64,
    pub notes: Vec<String>,
}

/// Normalize a repository path or remote URL into a canonical identity key for deduplication.
pub fn canonical_repo_key(name: &str, path_or_url: &str) -> String {
    let trimmed = path_or_url
        .trim()
        .trim_end_matches(['/', '\\'])
        .to_lowercase();
    let no_git = trimmed.strip_suffix(".git").unwrap_or(&trimmed);

    if let Some(pos) = no_git.find("github.com/") {
        return format!("github:{}", &no_git[pos + "github.com/".len()..]);
    }
    if let Some(pos) = no_git.find("github.com:") {
        return format!("github:{}", &no_git[pos + "github.com:".len()..]);
    }
    if let Some(pos) = no_git.find("gitlab.com/") {
        return format!("gitlab:{}", &no_git[pos + "gitlab.com/".len()..]);
    }
    // Fallback to lowercased repository basename for matching local + remote copies
    let leaf = name.trim().to_lowercase();
    if !leaf.is_empty() {
        format!("name:{}", leaf)
    } else {
        format!("path:{}", no_git)
    }
}

/// Detect whether a `RawRepositoryData` record originated from a remote API provider.
pub fn is_remote_repo(repo: &RawRepositoryData) -> bool {
    let p = repo.path.to_lowercase();
    p.starts_with("https://")
        || p.starts_with("http://")
        || p.starts_with("git@")
        || p.starts_with("ssh://")
}

/// Merge local and online `RawRepositoryData` into a single deduplicated repository list
/// with explicit source provenance and coverage statistics.
pub fn unify_repositories(
    local_repos: Vec<RawRepositoryData>,
    remote_repos: Vec<RawRepositoryData>,
    year: i32,
    timezone_offset_minutes: i32,
) -> (Vec<RawRepositoryData>, UnifiedSourceCoverage) {
    let offset = FixedOffset::east_opt(timezone_offset_minutes * 60)
        .unwrap_or_else(|| FixedOffset::east_opt(0).unwrap());

    let local_count = local_repos.len();
    let remote_count = remote_repos.len();
    let mut merged: HashMap<String, (RawRepositoryData, bool, bool)> = HashMap::new();
    let mut dup_repos = 0usize;
    let mut dup_commits = 0u64;

    let mut insert = |repo: RawRepositoryData, is_remote: bool| {
        let primary_key = canonical_repo_key(&repo.name, &repo.path);
        let name_key = format!("name:{}", repo.name.trim().to_lowercase());
        // Match existing entry by canonical key OR matching local/remote basename
        let existing_key = if merged.contains_key(&primary_key) {
            Some(primary_key.clone())
        } else if merged.contains_key(&name_key) {
            Some(name_key.clone())
        } else {
            merged
                .keys()
                .find(|k| k.ends_with(&format!("/{}", repo.name.trim().to_lowercase())))
                .cloned()
        };

        if let Some(ekey) = existing_key {
            let (existing, has_local, has_remote) = merged.get_mut(&ekey).unwrap();
            dup_repos += 1;
            if is_remote {
                *has_remote = true;
            } else {
                *has_local = true;
            }
            // Merge unique commits by SHA, preferring richer local diff info when both exist
            let mut sha_index: HashMap<String, usize> = existing
                .commits
                .iter()
                .enumerate()
                .map(|(i, c)| (c.hash.clone(), i))
                .collect();

            for c in repo.commits {
                if let Some(&idx) = sha_index.get(&c.hash) {
                    dup_commits += 1;
                    if existing.commits[idx].files.is_empty() && !c.files.is_empty() {
                        existing.commits[idx] = c;
                    }
                } else {
                    sha_index.insert(c.hash.clone(), existing.commits.len());
                    existing.commits.push(c);
                }
            }
            for w in repo.warnings {
                if !existing.warnings.contains(&w) {
                    existing.warnings.push(w);
                }
            }
            if !is_remote && is_remote_repo(existing) {
                existing.path = repo.path;
            }
        } else {
            merged.insert(primary_key, (repo, !is_remote, is_remote));
        }
    };

    for r in local_repos {
        insert(r, false);
    }
    for r in remote_repos {
        insert(r, true);
    }

    let mut shared = 0usize;
    let mut repo_sources = HashMap::new();
    let mut out = Vec::with_capacity(merged.len());
    let mut total_unique_commits = 0u64;
    let mut returning_projects = 0usize;
    let mut new_projects = 0usize;
    let mut best_consistent: Option<(String, usize)> = None;

    for (_, (repo, has_local, has_remote)) in merged {
        let source = match (has_local, has_remote) {
            (true, true) => {
                shared += 1;
                RepositorySource::Both
            }
            (true, false) => RepositorySource::Local,
            _ => RepositorySource::Online,
        };
        repo_sources.insert(repo.name.clone(), source);

        let mut has_prev_year = false;
        let mut active_days_in_year = HashSet::new();
        let mut commits_in_year = 0u64;

        for c in &repo.commits {
            if let Some(dt) = DateTime::from_timestamp(c.author_timestamp, 0) {
                let ldt = dt.with_timezone(&offset);
                if ldt.year() == year {
                    commits_in_year += 1;
                    active_days_in_year.insert(ldt.date_naive());
                } else if ldt.year() < year {
                    has_prev_year = true;
                }
            }
        }

        if commits_in_year > 0 {
            if has_prev_year {
                returning_projects += 1;
            } else {
                new_projects += 1;
            }
            let days = active_days_in_year.len();
            if best_consistent
                .as_ref()
                .map(|(_, d)| days > *d)
                .unwrap_or(true)
            {
                best_consistent = Some((repo.name.clone(), days));
            }
        }

        total_unique_commits += commits_in_year;
        out.push(repo);
    }

    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

    let mut notes = Vec::new();
    if dup_repos > 0 {
        notes.push(format!(
            "Merged {} duplicate repository record(s) present in both local and online sources.",
            dup_repos
        ));
    }
    if dup_commits > 0 {
        notes.push(format!(
            "Removed {} duplicate commit SHA(s) across shared histories.",
            dup_commits
        ));
    }
    if remote_count > 0 {
        notes.push(
            "Online GitHub repositories contribute commit metadata via REST API without cloning."
                .to_string(),
        );
    }

    let coverage = UnifiedSourceCoverage {
        local_repositories: local_count,
        online_repositories: remote_count,
        shared_repositories: shared,
        unique_repositories: out.len(),
        duplicate_repositories_merged: dup_repos,
        duplicate_commits_removed: dup_commits,
        total_unique_commits,
        repo_sources,
        returning_projects,
        new_projects,
        most_consistent_repository: best_consistent.map(|(n, _)| n),
        average_commits_per_month: ((total_unique_commits as f64 / 12.0) * 10.0).round() / 10.0,
        notes,
    };

    (out, coverage)
}

#[cfg(test)]
mod tests {
    use super::*;
    use shared_models::RawCommit;

    fn mk_commit(hash: &str, repo: &str, ts: i64) -> RawCommit {
        RawCommit {
            hash: hash.into(),
            short_hash: hash[..7.min(hash.len())].into(),
            repo_name: repo.into(),
            repo_path: repo.into(),
            author_name: "Dev".into(),
            author_email: "d@e.com".into(),
            author_timestamp: ts,
            author_tz_offset_minutes: 0,
            committer_name: "Dev".into(),
            committer_email: "d@e.com".into(),
            committer_timestamp: ts,
            summary: "work".into(),
            is_merge: false,
            parent_count: 1,
            additions: 10,
            deletions: 2,
            files: vec![],
        }
    }

    #[test]
    fn merges_shared_local_and_online_repos_without_double_counting() {
        let local = RawRepositoryData {
            name: "my-app".into(),
            path: "D:/Projects/my-app".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec!["main".into()],
            tags: vec![],
            commits: vec![
                mk_commit("sha-shared", "my-app", 1_767_261_600), // 2026
                mk_commit("sha-old", "my-app", 1_735_689_600),    // 2025 (returning!)
            ],
            warnings: vec![],
        };
        let remote = RawRepositoryData {
            name: "my-app".into(),
            path: "https://github.com/user/my-app.git".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec!["main".into()],
            tags: vec![],
            commits: vec![
                mk_commit("sha-shared", "user/my-app", 1_767_261_600), // duplicate!
                mk_commit("sha-remote-only", "user/my-app", 1_767_348_000), // 2026
            ],
            warnings: vec![],
        };
        let online_only = RawRepositoryData {
            name: "cli-tool".into(),
            path: "https://github.com/user/cli-tool".into(),
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: Some("main".into()),
            branches: vec!["main".into()],
            tags: vec![],
            commits: vec![mk_commit("sha-cli-1", "user/cli-tool", 1_767_434_400)],
            warnings: vec![],
        };

        let (unified, cov) = unify_repositories(vec![local], vec![remote, online_only], 2026, 0);
        // "my-app" merges by basename fallback into 1 unique repo + "cli-tool" = 2 unique
        assert_eq!(unified.len(), 2);
        assert_eq!(cov.unique_repositories, 2);
        assert_eq!(cov.duplicate_repositories_merged, 1);
        assert_eq!(cov.duplicate_commits_removed, 1);
        assert_eq!(cov.total_unique_commits, 3);
        assert_eq!(cov.shared_repositories, 1);
        assert_eq!(cov.returning_projects, 1);
        assert_eq!(cov.new_projects, 1);
    }
}
