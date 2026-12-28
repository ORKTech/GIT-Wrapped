use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum CloneError {
    #[error("Invalid or unsupported repository URL: {0}")]
    InvalidUrl(String),
    #[error("Clone was cancelled")]
    Cancelled,
    #[error("Git command is not available on PATH. Install Git to import online repositories.")]
    GitMissing,
    #[error("Clone failed: {0}")]
    Failed(String),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
}

/// Validate a remote Git URL safely.
/// Allows only `https://`, `http://`, `ssh://`, and SCP-like `git@host:owner/repo(.git)` URLs.
/// Rejects `file://`, whitespace, leading dashes, and shell metacharacters.
pub fn validate_remote_url(raw: &str) -> Result<String, CloneError> {
    let url = raw.trim();
    if url.is_empty() {
        return Err(CloneError::InvalidUrl("URL cannot be empty.".to_string()));
    }
    if url.starts_with('-') {
        return Err(CloneError::InvalidUrl(
            "URL cannot start with '-'.".to_string(),
        ));
    }
    if url
        .chars()
        .any(|c| c.is_whitespace() || matches!(c, ';' | '&' | '|' | '`' | '$'))
    {
        return Err(CloneError::InvalidUrl(
            "URL contains unsupported characters.".to_string(),
        ));
    }

    let allowed = url.starts_with("https://")
        || url.starts_with("http://")
        || url.starts_with("ssh://")
        || url.starts_with("git@");

    if !allowed {
        return Err(CloneError::InvalidUrl(
            "Only https://, http://, ssh://, or git@ repository URLs are supported.".to_string(),
        ));
    }

    // Normalize common GitHub/GitLab URLs without `.git` suffix (safe to pass as-is to git)
    Ok(url.to_string())
}

/// Extract a filesystem-safe repository folder name from a remote URL.
pub fn repo_name_from_url(url: &str) -> String {
    let trimmed = url.trim().trim_end_matches('/');
    let after_sep = trimmed.rsplit(['/', ':']).next().unwrap_or("repository");
    let without_git = after_sep.strip_suffix(".git").unwrap_or(after_sep);
    let safe: String = without_git
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c
            } else {
                '-'
            }
        })
        .collect();
    if safe.is_empty() || safe == "." || safe == ".." {
        "repository".to_string()
    } else {
        safe
    }
}

/// Clone a remote Git repository safely into `dest_parent/<repo_name>` without executing hooks.
/// Uses the system `git` binary with `core.hooksPath` disabled and supports cancellation.
pub fn clone_repository_safe(
    raw_url: &str,
    dest_parent: &Path,
    cancel_flag: Option<Arc<AtomicBool>>,
) -> Result<PathBuf, CloneError> {
    let url = validate_remote_url(raw_url)?;
    let repo_name = repo_name_from_url(&url);
    std::fs::create_dir_all(dest_parent)?;

    let mut target = dest_parent.join(&repo_name);
    if target.exists() {
        let suffix = chrono::Utc::now().timestamp();
        target = dest_parent.join(format!("{}-{}", repo_name, suffix));
    }

    let null_hooks = if cfg!(windows) { "NUL" } else { "/dev/null" };

    let mut child = Command::new("git")
        .arg("-c")
        .arg(format!("core.hooksPath={}", null_hooks))
        .arg("-c")
        .arg("core.symlinks=false")
        .arg("clone")
        .arg("--no-recurse-submodules")
        .arg("--")
        .arg(&url)
        .arg(&target)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env("GIT_TERMINAL_PROMPT", "0")
        .spawn()
        .map_err(|e| {
            if e.kind() == std::io::ErrorKind::NotFound {
                CloneError::GitMissing
            } else {
                CloneError::Io(e)
            }
        })?;

    loop {
        if let Some(flag) = &cancel_flag {
            if flag.load(Ordering::Relaxed) {
                let _ = child.kill();
                let _ = child.wait();
                let _ = std::fs::remove_dir_all(&target);
                return Err(CloneError::Cancelled);
            }
        }

        match child.try_wait()? {
            Some(status) => {
                if status.success() {
                    return Ok(target);
                }
                let output = child.wait_with_output()?;
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                let _ = std::fs::remove_dir_all(&target);
                let friendly = if stderr.contains("Authentication failed")
                    || stderr.contains("could not read Username")
                {
                    "Authentication required. Configure Git Credential Manager for private repositories, or import a public repository URL.".to_string()
                } else if stderr.contains("not found")
                    || stderr.contains("does not appear to be a git repository")
                {
                    "Repository not found or URL is invalid. Double-check the URL and try again."
                        .to_string()
                } else if stderr.is_empty() {
                    format!("git clone exited with status {}", status)
                } else {
                    stderr
                };
                return Err(CloneError::Failed(friendly));
            }
            None => std::thread::sleep(std::time::Duration::from_millis(120)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_safe_urls_and_rejects_unsafe() {
        assert!(validate_remote_url("https://github.com/rust-lang/rust").is_ok());
        assert!(validate_remote_url("https://gitlab.com/org/repo.git").is_ok());
        assert!(validate_remote_url("git@github.com:org/repo.git").is_ok());
        assert!(validate_remote_url("file:///etc/passwd").is_err());
        assert!(validate_remote_url("--upload-pack=evil").is_err());
        assert!(validate_remote_url("https://example.com/a;rm -rf /").is_err());
        assert!(validate_remote_url("").is_err());
    }

    #[test]
    fn extracts_repo_names_cleanly() {
        assert_eq!(
            repo_name_from_url("https://github.com/user/my-app.git"),
            "my-app"
        );
        assert_eq!(
            repo_name_from_url("https://github.com/user/my-app/"),
            "my-app"
        );
        assert_eq!(
            repo_name_from_url("git@github.com:user/cool_lib.git"),
            "cool_lib"
        );
    }

    #[test]
    fn failed_clone_returns_friendly_error() {
        let tmp = tempfile::TempDir::new().unwrap();
        let err = clone_repository_safe(
            "https://github.com/nonexistent-owner-gw-test/nonexistent-repo-gw-test-999999.git",
            tmp.path(),
            None,
        )
        .unwrap_err();
        // Either fails cleanly or reports missing network/auth — must never panic
        assert!(!err.to_string().is_empty());
    }
}
