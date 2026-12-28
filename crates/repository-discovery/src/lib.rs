use git2::Repository;
use shared_models::{RepositoryInfo, RepositoryValidationResult};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

const SKIP_DIRS: &[&str] = &[
    "node_modules",
    "target",
    ".cargo",
    "dist",
    "build",
    ".next",
    "__pycache__",
    ".venv",
    "venv",
    "vendor",
    ".git",
    "Library",
    "AppData",
];

/// Normalize a path string consistently for duplicate detection.
pub fn normalize_path(path: &Path) -> String {
    let canonical = path.canonicalize().unwrap_or_else(|_| path.to_path_buf());
    let s = canonical.to_string_lossy().to_string();
    // Strip Windows extended-length path prefix for clean display and comparison
    let stripped = s.strip_prefix(r"\\?\").unwrap_or(&s);
    stripped.trim_end_matches(['/', '\\']).to_string()
}

/// Extract a human-friendly repository name from its path.
pub fn repo_name_from_path(path: &Path) -> String {
    let norm = normalize_path(path);
    Path::new(&norm)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| norm)
}

/// Validate a single local path as a Git repository (read-only).
pub fn validate_repository(path: &Path) -> RepositoryValidationResult {
    let norm = normalize_path(path);
    let name = repo_name_from_path(path);

    if !path.exists() {
        return RepositoryValidationResult {
            path: norm,
            is_valid: false,
            name,
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: None,
            remote_url: None,
            error: Some("Path does not exist.".to_string()),
        };
    }

    match Repository::open(path) {
        Ok(repo) => {
            let is_empty = repo.is_empty().unwrap_or(true);
            let is_shallow = repo.is_shallow();
            let is_bare = repo.is_bare();
            let default_branch = repo
                .head()
                .ok()
                .and_then(|h| h.shorthand().map(|s| s.to_string()));
            let remote_url = repo
                .find_remote("origin")
                .ok()
                .and_then(|r| r.url().map(|u| u.to_string()));

            RepositoryValidationResult {
                path: norm,
                is_valid: true,
                name,
                is_empty,
                is_shallow,
                is_bare,
                default_branch,
                remote_url,
                error: None,
            }
        }
        Err(err) => RepositoryValidationResult {
            path: norm,
            is_valid: false,
            name,
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            default_branch: None,
            remote_url: None,
            error: Some(format!("Not a valid Git repository: {}", err.message())),
        },
    }
}

/// Build a full `RepositoryInfo` record from a local path (read-only).
pub fn inspect_repository(path: &Path) -> RepositoryInfo {
    let norm = normalize_path(path);
    let name = repo_name_from_path(path);
    let id = uuid::Uuid::new_v4().to_string();

    if !path.exists() {
        return RepositoryInfo {
            id,
            name,
            path: norm,
            is_valid: false,
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            excluded: false,
            selected: false,
            default_branch: None,
            head_commit: None,
            commit_count_estimate: None,
            remote_url: None,
            last_commit_at: None,
            last_analyzed_at: None,
            validation_error: Some("Path does not exist.".to_string()),
        };
    }

    match Repository::open(path) {
        Ok(repo) => {
            let is_empty = repo.is_empty().unwrap_or(true);
            let is_shallow = repo.is_shallow();
            let is_bare = repo.is_bare();
            let head = repo.head().ok();
            let default_branch = head
                .as_ref()
                .and_then(|h| h.shorthand().map(|s| s.to_string()));
            let head_commit = head.as_ref().and_then(|h| h.target()).map(|o| {
                let s = o.to_string();
                s[..7.min(s.len())].to_string()
            });
            let last_commit_at = head
                .as_ref()
                .and_then(|h| h.peel_to_commit().ok())
                .and_then(|c| {
                    chrono::DateTime::from_timestamp(c.author().when().seconds(), 0)
                        .map(|dt| dt.to_rfc3339())
                });
            let remote_url = repo
                .find_remote("origin")
                .ok()
                .and_then(|r| r.url().map(|u| u.to_string()));

            let commit_count_estimate = if is_empty {
                Some(0)
            } else {
                repo.revwalk().ok().and_then(|mut walk| {
                    walk.push_head().ok()?;
                    let mut count = 0u64;
                    for item in walk.by_ref() {
                        if item.is_ok() {
                            count += 1;
                            if count >= 50_000 {
                                break;
                            }
                        }
                    }
                    Some(count)
                })
            };

            RepositoryInfo {
                id,
                name,
                path: norm,
                is_valid: true,
                is_empty,
                is_shallow,
                is_bare,
                excluded: false,
                selected: true,
                default_branch,
                head_commit,
                commit_count_estimate,
                remote_url,
                last_commit_at,
                last_analyzed_at: None,
                validation_error: None,
            }
        }
        Err(err) => RepositoryInfo {
            id,
            name,
            path: norm,
            is_valid: false,
            is_empty: false,
            is_shallow: false,
            is_bare: false,
            excluded: false,
            selected: false,
            default_branch: None,
            head_commit: None,
            commit_count_estimate: None,
            remote_url: None,
            last_commit_at: None,
            last_analyzed_at: None,
            validation_error: Some(err.message().to_string()),
        },
    }
}

/// Recursively scan a folder for Git repositories (supporting nested repos).
/// Respects `max_depth` and skips common build/dependency directories.
pub fn discover_repositories(root: &Path, max_depth: usize) -> Vec<RepositoryInfo> {
    let mut results = Vec::new();
    let mut seen_paths = HashSet::new();

    if !root.exists() {
        return results;
    }

    // Check if root itself is a Git repo
    let root_norm = normalize_path(root);
    if is_git_repo_dir(root) && seen_paths.insert(root_norm.to_lowercase()) {
        results.push(inspect_repository(root));
    }

    let walker = WalkDir::new(root)
        .max_depth(max_depth)
        .follow_links(false)
        .into_iter()
        .filter_entry(|entry| {
            if entry.depth() == 0 {
                return true;
            }
            if !entry.file_type().is_dir() {
                return false;
            }
            let name = entry.file_name().to_string_lossy();
            !SKIP_DIRS.iter().any(|skip| name.eq_ignore_ascii_case(skip))
        });

    for entry in walker.flatten() {
        if entry.depth() == 0 || !entry.file_type().is_dir() {
            continue;
        }
        let path: PathBuf = entry.path().to_path_buf();
        if is_git_repo_dir(&path) {
            let norm = normalize_path(&path);
            if seen_paths.insert(norm.to_lowercase()) {
                results.push(inspect_repository(&path));
            }
        }
    }

    results.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    results
}

/// Fast check to see if a directory contains a `.git` entry (dir or worktree file).
fn is_git_repo_dir(path: &Path) -> bool {
    let git_entry = path.join(".git");
    if git_entry.exists() {
        return true;
    }
    // Also detect bare repositories with HEAD + objects + refs
    path.join("HEAD").is_file() && path.join("objects").is_dir() && path.join("refs").is_dir()
}

/// Deduplicate a list of repository infos by normalized lowercase path.
pub fn deduplicate_repositories(repos: Vec<RepositoryInfo>) -> Vec<RepositoryInfo> {
    let mut seen = HashSet::new();
    let mut out = Vec::with_capacity(repos.len());
    for repo in repos {
        let key = normalize_path(Path::new(&repo.path)).to_lowercase();
        if seen.insert(key) {
            out.push(repo);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::TempDir;

    fn init_repo(dir: &Path) {
        Repository::init(dir).expect("init git repo");
    }

    #[test]
    fn validates_empty_repo() {
        let tmp = TempDir::new().unwrap();
        init_repo(tmp.path());
        let res = validate_repository(tmp.path());
        assert!(res.is_valid);
        assert!(res.is_empty);
        assert!(!res.is_bare);
    }

    #[test]
    fn rejects_non_repo() {
        let tmp = TempDir::new().unwrap();
        let res = validate_repository(tmp.path());
        assert!(!res.is_valid);
        assert!(res.error.is_some());
    }

    #[test]
    fn discovers_nested_repositories_and_skips_node_modules() {
        let tmp = TempDir::new().unwrap();
        let repo_a = tmp.path().join("alpha");
        let repo_b = tmp.path().join("group").join("beta");
        let ignored = tmp.path().join("node_modules").join("fake");
        fs::create_dir_all(&repo_a).unwrap();
        fs::create_dir_all(&repo_b).unwrap();
        fs::create_dir_all(&ignored).unwrap();
        init_repo(&repo_a);
        init_repo(&repo_b);
        init_repo(&ignored);

        let found = discover_repositories(tmp.path(), 4);
        let names: Vec<_> = found.iter().map(|r| r.name.as_str()).collect();
        assert_eq!(names, vec!["alpha", "beta"]);
    }

    #[test]
    fn deduplicates_identical_paths() {
        let tmp = TempDir::new().unwrap();
        init_repo(tmp.path());
        let r1 = inspect_repository(tmp.path());
        let r2 = inspect_repository(tmp.path());
        let deduped = deduplicate_repositories(vec![r1, r2]);
        assert_eq!(deduped.len(), 1);
    }
}
