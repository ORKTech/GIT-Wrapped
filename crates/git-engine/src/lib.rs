pub mod online_clone;
pub mod remote_github;

use git2::{DiffDelta, DiffOptions, Oid, Repository, Sort};
use repository_discovery::repo_name_from_path;
use shared_models::{FileChange, FileChangeStatus, RawCommit, RawRepositoryData};
use std::collections::HashSet;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum GitEngineError {
    #[error("Repository path does not exist: {0}")]
    PathNotFound(String),
    #[error("Failed to open repository '{path}': {message}")]
    OpenFailed { path: String, message: String },
    #[error("Analysis was cancelled")]
    Cancelled,
    #[error("Git error: {0}")]
    Git(#[from] git2::Error),
}

/// Options controlling read-only commit extraction.
#[derive(Debug, Clone)]
pub struct ExtractOptions {
    /// Only extract commits whose author timestamp falls within `[min_timestamp, max_timestamp]`.
    /// Using a small buffer around the target year ensures timezone shifts near Jan 1 / Dec 31 are preserved.
    pub min_timestamp: Option<i64>,
    pub max_timestamp: Option<i64>,
    /// Maximum number of commits to extract per repository (safety cap for huge repos).
    pub max_commits: Option<usize>,
    /// Whether to compute line-level diffs (additions/deletions/files).
    pub include_diffs: bool,
    /// Shared cancellation flag.
    pub cancel_flag: Option<Arc<AtomicBool>>,
}

impl Default for ExtractOptions {
    fn default() -> Self {
        Self {
            min_timestamp: None,
            max_timestamp: None,
            max_commits: None,
            include_diffs: true,
            cancel_flag: None,
        }
    }
}

/// Extract read-only repository history for a single local Git repository.
///
/// Guarantees:
/// - Never writes to or modifies the repository.
/// - Never executes repository hooks or external scripts.
/// - Gracefully handles empty repositories, shallow clones, missing author names, and binary files.
pub fn extract_repository_data<F>(
    path: &Path,
    options: &ExtractOptions,
    mut on_progress: F,
) -> Result<RawRepositoryData, GitEngineError>
where
    F: FnMut(u64, &str),
{
    if !path.exists() {
        return Err(GitEngineError::PathNotFound(path.display().to_string()));
    }

    let repo = Repository::open(path).map_err(|e| GitEngineError::OpenFailed {
        path: path.display().to_string(),
        message: e.message().to_string(),
    })?;

    let name = repo_name_from_path(path);
    let norm_path = repository_discovery::normalize_path(path);
    let is_empty = repo.is_empty().unwrap_or(true);
    let is_shallow = repo.is_shallow();
    let is_bare = repo.is_bare();
    let mut warnings = Vec::new();

    if is_shallow {
        warnings.push(format!(
            "Repository '{}' is a shallow clone; older history may be missing.",
            name
        ));
    }

    let default_branch = repo
        .head()
        .ok()
        .and_then(|h| h.shorthand().map(|s| s.to_string()));

    let branches = collect_branches(&repo);
    let tags = collect_tags(&repo);

    if is_empty {
        warnings.push(format!("Repository '{}' has no commits yet.", name));
        return Ok(RawRepositoryData {
            name,
            path: norm_path,
            is_empty: true,
            is_shallow,
            is_bare,
            default_branch,
            branches,
            tags,
            commits: Vec::new(),
            warnings,
        });
    }

    let mut revwalk = repo.revwalk()?;
    revwalk.set_sorting(Sort::TIME)?;

    // Walk HEAD first; if HEAD is unborn or detached, fallback to all local branch refs
    if revwalk.push_head().is_err() {
        if let Ok(refs) = repo.references() {
            for r in refs.flatten() {
                if let Some(target) = r.target() {
                    let _ = revwalk.push(target);
                }
            }
        }
    }

    let mut commits = Vec::new();
    let mut seen_oids = HashSet::new();
    let mut processed = 0u64;

    for oid_result in revwalk {
        if let Some(flag) = &options.cancel_flag {
            if flag.load(Ordering::Relaxed) {
                return Err(GitEngineError::Cancelled);
            }
        }

        let oid = match oid_result {
            Ok(id) => id,
            Err(err) => {
                warnings.push(format!(
                    "Skipped unreadable commit object: {}",
                    err.message()
                ));
                continue;
            }
        };

        if !seen_oids.insert(oid) {
            continue;
        }

        let commit = match repo.find_commit(oid) {
            Ok(c) => c,
            Err(err) => {
                warnings.push(format!(
                    "Skipped unreadable commit {}: {}",
                    short_oid(oid),
                    err.message()
                ));
                continue;
            }
        };

        processed += 1;
        if processed % 100 == 0 {
            on_progress(processed, &name);
        }

        let author = commit.author();
        let author_ts = author.when().seconds();
        let author_tz = author.when().offset_minutes();

        // Filter by timestamp window (note: commits aren't strictly monotonic in author time due to rebases/merges,
        // so we skip rather than break to avoid missing rebased commits).
        if let Some(min_ts) = options.min_timestamp {
            if author_ts < min_ts {
                continue;
            }
        }
        if let Some(max_ts) = options.max_timestamp {
            if author_ts > max_ts {
                continue;
            }
        }

        if let Some(cap) = options.max_commits {
            if commits.len() >= cap {
                warnings.push(format!(
                    "Reached commit analysis limit ({}) for '{}'.",
                    cap, name
                ));
                break;
            }
        }

        let committer = commit.committer();
        let author_name = sanitize_name(author.name());
        let author_email = author.email().unwrap_or("").trim().to_string();
        let committer_name = sanitize_name(committer.name());
        let committer_email = committer.email().unwrap_or("").trim().to_string();

        let parent_count = commit.parent_count();
        let is_merge = parent_count > 1;
        let summary = commit
            .summary()
            .unwrap_or("(no commit message)")
            .trim()
            .to_string();

        let (additions, deletions, files) = if options.include_diffs && !is_merge {
            compute_commit_diff(&repo, &commit)
        } else {
            (0, 0, Vec::new())
        };

        let hash = oid.to_string();
        let short_hash = short_oid(oid);

        commits.push(RawCommit {
            hash,
            short_hash,
            repo_name: name.clone(),
            repo_path: norm_path.clone(),
            author_name,
            author_email,
            author_timestamp: author_ts,
            author_tz_offset_minutes: author_tz,
            committer_name,
            committer_email,
            committer_timestamp: committer.when().seconds(),
            summary,
            is_merge,
            parent_count,
            additions,
            deletions,
            files,
        });
    }

    on_progress(processed, &name);

    Ok(RawRepositoryData {
        name,
        path: norm_path,
        is_empty,
        is_shallow,
        is_bare,
        default_branch,
        branches,
        tags,
        commits,
        warnings,
    })
}

fn sanitize_name(name: Option<&str>) -> String {
    match name.map(|s| s.trim()) {
        Some(s) if !s.is_empty() => s.to_string(),
        _ => "Unknown Author".to_string(),
    }
}

fn short_oid(oid: Oid) -> String {
    let s = oid.to_string();
    s[..7.min(s.len())].to_string()
}

fn collect_branches(repo: &Repository) -> Vec<String> {
    let mut branches = Vec::new();
    if let Ok(iter) = repo.branches(Some(git2::BranchType::Local)) {
        for item in iter.flatten() {
            if let Ok(Some(name)) = item.0.name() {
                branches.push(name.to_string());
            }
        }
    }
    branches.sort();
    branches
}

fn collect_tags(repo: &Repository) -> Vec<String> {
    let mut tags = Vec::new();
    if let Ok(names) = repo.tag_names(None) {
        for name in names.iter().flatten() {
            tags.push(name.to_string());
        }
    }
    tags
}

fn compute_commit_diff(
    repo: &Repository,
    commit: &git2::Commit<'_>,
) -> (u64, u64, Vec<FileChange>) {
    let tree = match commit.tree() {
        Ok(t) => t,
        Err(_) => return (0, 0, Vec::new()),
    };

    let parent_tree = if commit.parent_count() > 0 {
        commit.parent(0).ok().and_then(|p| p.tree().ok())
    } else {
        None
    };

    let mut opts = DiffOptions::new();
    opts.ignore_submodules(true)
        .disable_pathspec_match(true)
        .skip_binary_check(false);

    let mut diff = match repo.diff_tree_to_tree(parent_tree.as_ref(), Some(&tree), Some(&mut opts))
    {
        Ok(d) => d,
        Err(_) => return (0, 0, Vec::new()),
    };

    // Detect renames without modifying the repo
    let mut find_opts = git2::DiffFindOptions::new();
    find_opts.renames(true).copies(false);
    let _ = diff.find_similar(Some(&mut find_opts));

    let mut files: Vec<FileChange> = Vec::new();
    let mut total_add = 0u64;
    let mut total_del = 0u64;

    let mut file_indices: std::collections::HashMap<String, usize> =
        std::collections::HashMap::new();

    for delta_idx in 0..diff.deltas().len() {
        if let Some(delta) = diff.get_delta(delta_idx) {
            let change = delta_to_file_change(&delta);
            let key = change.path.clone();
            file_indices.insert(key, files.len());
            files.push(change);
        }
    }

    // Walk line changes to count additions/deletions per file and capture lazy binary flags
    let mut binary_paths: Vec<String> = Vec::new();
    let _ = diff.foreach(
        &mut |_, _| true,
        Some(&mut |delta, _| {
            let path = delta
                .new_file()
                .path()
                .or_else(|| delta.old_file().path())
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_default();
            binary_paths.push(path);
            true
        }),
        None,
        Some(&mut |delta, _hunk, line| {
            let path = delta
                .new_file()
                .path()
                .or_else(|| delta.old_file().path())
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_default();

            let is_binary = delta.new_file().is_binary() || delta.old_file().is_binary();
            if is_binary {
                return true;
            }

            match line.origin() {
                '+' => {
                    total_add += 1;
                    if let Some(&idx) = file_indices.get(&path) {
                        files[idx].additions += 1;
                    }
                }
                '-' => {
                    total_del += 1;
                    if let Some(&idx) = file_indices.get(&path) {
                        files[idx].deletions += 1;
                    }
                }
                _ => {}
            }
            true
        }),
    );

    for p in binary_paths {
        if let Some(&idx) = file_indices.get(&p) {
            files[idx].is_binary = true;
        }
    }

    (total_add, total_del, files)
}

fn delta_to_file_change(delta: &DiffDelta<'_>) -> FileChange {
    let status = match delta.status() {
        git2::Delta::Added => FileChangeStatus::Added,
        git2::Delta::Modified => FileChangeStatus::Modified,
        git2::Delta::Deleted => FileChangeStatus::Deleted,
        git2::Delta::Renamed => FileChangeStatus::Renamed,
        git2::Delta::Copied => FileChangeStatus::Copied,
        git2::Delta::Typechange => FileChangeStatus::TypeChange,
        _ => FileChangeStatus::Other,
    };

    let new_path = delta
        .new_file()
        .path()
        .map(|p| p.to_string_lossy().replace('\\', "/"));
    let old_path = delta
        .old_file()
        .path()
        .map(|p| p.to_string_lossy().replace('\\', "/"));

    let path = new_path
        .clone()
        .or_else(|| old_path.clone())
        .unwrap_or_default();
    let renamed_from = if status == FileChangeStatus::Renamed {
        old_path
    } else {
        None
    };

    let is_binary = delta.new_file().is_binary() || delta.old_file().is_binary();

    FileChange {
        path,
        old_path: renamed_from,
        status,
        additions: 0,
        deletions: 0,
        is_binary,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use git2::{Signature, Time};
    use std::fs;
    use tempfile::TempDir;

    fn make_commit(
        repo: &Repository,
        filename: &str,
        content: &str,
        message: &str,
        author_name: &str,
        author_email: &str,
        ts: i64,
    ) -> Oid {
        let workdir = repo.workdir().unwrap();
        let file_path = workdir.join(filename);
        if let Some(parent) = file_path.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        fs::write(&file_path, content).unwrap();
        let mut index = repo.index().unwrap();
        index.add_path(Path::new(filename)).unwrap();
        index.write().unwrap();
        let tree_id = index.write_tree().unwrap();
        let tree = repo.find_tree(tree_id).unwrap();
        let sig = Signature::new(author_name, author_email, &Time::new(ts, 0)).unwrap();

        let parents: Vec<git2::Commit<'_>> = repo
            .head()
            .ok()
            .and_then(|h| h.peel_to_commit().ok())
            .into_iter()
            .collect();
        let parent_refs: Vec<&git2::Commit<'_>> = parents.iter().collect();

        repo.commit(Some("HEAD"), &sig, &sig, message, &tree, &parent_refs)
            .unwrap()
    }

    #[test]
    fn extracts_empty_repo_gracefully() {
        let tmp = TempDir::new().unwrap();
        Repository::init(tmp.path()).unwrap();
        let data =
            extract_repository_data(tmp.path(), &ExtractOptions::default(), |_, _| {}).unwrap();
        assert!(data.is_empty);
        assert!(data.commits.is_empty());
        assert!(!data.warnings.is_empty());
    }

    #[test]
    fn extracts_commits_and_diff_stats() {
        let tmp = TempDir::new().unwrap();
        let repo = Repository::init(tmp.path()).unwrap();
        make_commit(
            &repo,
            "main.rs",
            "fn main() {}\n",
            "init",
            "Alice",
            "a@example.com",
            1_767_225_600,
        );
        make_commit(
            &repo,
            "main.rs",
            "fn main() {\n    println!(\"hi\");\n}\n",
            "greet",
            "Alice",
            "a@example.com",
            1_767_312_000,
        );

        let data =
            extract_repository_data(tmp.path(), &ExtractOptions::default(), |_, _| {}).unwrap();
        assert_eq!(data.commits.len(), 2);
        assert_eq!(data.commits[0].summary, "greet");
        assert_eq!(data.commits[0].additions, 3);
        assert_eq!(data.commits[0].deletions, 1);
    }

    #[test]
    fn handles_missing_author_name() {
        assert_eq!(sanitize_name(None), "Unknown Author");
        assert_eq!(sanitize_name(Some("")), "Unknown Author");
        assert_eq!(sanitize_name(Some("   ")), "Unknown Author");
        assert_eq!(sanitize_name(Some(" Alice ")), "Alice");
    }

    #[test]
    fn respects_cancellation_flag() {
        let tmp = TempDir::new().unwrap();
        let repo = Repository::init(tmp.path()).unwrap();
        make_commit(&repo, "a.txt", "1\n", "c1", "Dev", "d@e.com", 1_767_225_600);

        let flag = Arc::new(AtomicBool::new(true));
        let opts = ExtractOptions {
            cancel_flag: Some(flag),
            ..Default::default()
        };
        let err = extract_repository_data(tmp.path(), &opts, |_, _| {}).unwrap_err();
        assert!(matches!(err, GitEngineError::Cancelled));
    }

    #[test]
    fn detects_binary_files() {
        let tmp = TempDir::new().unwrap();
        let repo = Repository::init(tmp.path()).unwrap();
        let bin_path = tmp.path().join("image.bin");
        fs::write(&bin_path, [0u8, 159, 146, 150, 0, 0, 255, 10]).unwrap();
        let mut index = repo.index().unwrap();
        index.add_path(Path::new("image.bin")).unwrap();
        index.write().unwrap();
        let tree_id = index.write_tree().unwrap();
        let tree = repo.find_tree(tree_id).unwrap();
        let sig = Signature::new("Dev", "d@e.com", &Time::new(1_767_225_600, 0)).unwrap();
        repo.commit(Some("HEAD"), &sig, &sig, "add binary", &tree, &[])
            .unwrap();

        let data =
            extract_repository_data(tmp.path(), &ExtractOptions::default(), |_, _| {}).unwrap();
        assert_eq!(data.commits.len(), 1);
        assert_eq!(data.commits[0].additions, 0);
        assert!(data.commits[0].files.iter().any(|f| f.is_binary));
    }
}
