use chrono::DateTime;
use serde::{Deserialize, Serialize};
use shared_models::{RawCommit, RawRepositoryData};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum RemoteError {
    #[error("Invalid GitHub repository URL: {0}")]
    InvalidUrl(String),
    #[error("Remote request cancelled")]
    Cancelled,
    #[error("GitHub API rate limit reached ({remaining}/{limit}). Try again later or provide an authorized token.")]
    RateLimited { remaining: String, limit: String },
    #[error("Repository not found or access denied (HTTP {status}). For private repos, provide an authorized GitHub token.")]
    NotFoundOrDenied { status: u16 },
    #[error("GitHub API returned HTTP {status}: {message}")]
    Http { status: u16, message: String },
    #[error("Network error contacting GitHub API: {0}")]
    Network(String),
    #[error("Failed to parse GitHub API response: {0}")]
    Parse(String),
}

/// Safe diagnostic summary returned alongside remote analysis (never contains credentials).
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RemoteDiagnostics {
    pub provider: String,
    pub owner: String,
    pub repo: String,
    pub last_http_status: u16,
    pub response_time_ms: u64,
    pub pages_fetched: usize,
    pub commits_retrieved: usize,
    pub unique_commits: usize,
    pub rate_limit_remaining: Option<String>,
    pub rate_limit_limit: Option<String>,
    pub cache_hit: bool,
    pub endpoints_queried: Vec<String>,
    pub notes: Vec<String>,
}

/// Parsed response from an HTTP GET call (abstracted for deterministic unit testing).
#[derive(Debug, Clone)]
pub struct HttpResponseData {
    pub status: u16,
    pub body: String,
    pub headers: HashMap<String, String>,
}

pub trait HttpFetcher {
    fn get(&self, url: &str, token: Option<&str>) -> Result<HttpResponseData, RemoteError>;
}

/// Real production HTTP fetcher using `ureq` with strict timeouts and `User-Agent`.
pub struct UreqFetcher {
    agent: ureq::Agent,
}

impl Default for UreqFetcher {
    fn default() -> Self {
        Self::new()
    }
}

impl UreqFetcher {
    pub fn new() -> Self {
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(12))
            .timeout_read(Duration::from_secs(20))
            .timeout_write(Duration::from_secs(12))
            .build();
        Self { agent }
    }
}

impl HttpFetcher for UreqFetcher {
    fn get(&self, url: &str, token: Option<&str>) -> Result<HttpResponseData, RemoteError> {
        let mut req = self
            .agent
            .get(url)
            .set("Accept", "application/vnd.github+json")
            .set("User-Agent", "Git-Wrapped/1.0")
            .set("X-GitHub-Api-Version", "2022-11-28");

        if let Some(tok) = token.map(|s| s.trim()).filter(|s| !s.is_empty()) {
            req = req.set("Authorization", &format!("Bearer {}", tok));
        }

        match req.call() {
            Ok(resp) => {
                let status = resp.status();
                let mut headers = HashMap::new();
                for name in resp.headers_names() {
                    if let Some(val) = resp.header(&name) {
                        headers.insert(name.to_lowercase(), val.to_string());
                    }
                }
                let body = resp
                    .into_string()
                    .map_err(|e| RemoteError::Network(e.to_string()))?;
                Ok(HttpResponseData {
                    status,
                    body,
                    headers,
                })
            }
            Err(ureq::Error::Status(status, resp)) => {
                let mut headers = HashMap::new();
                for name in resp.headers_names() {
                    if let Some(val) = resp.header(&name) {
                        headers.insert(name.to_lowercase(), val.to_string());
                    }
                }
                let body = resp.into_string().unwrap_or_default();
                Ok(HttpResponseData {
                    status,
                    body,
                    headers,
                })
            }
            Err(ureq::Error::Transport(t)) => Err(RemoteError::Network(t.to_string())),
        }
    }
}

/// Lightweight summary of a GitHub repository returned from profile discovery.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileRepoSummary {
    pub name: String,
    pub full_name: String,
    pub html_url: String,
    pub description: Option<String>,
    pub language: Option<String>,
    pub stargazers_count: u64,
    pub fork: bool,
    pub is_private: bool,
    pub pushed_at: Option<String>,
}

/// Extract a GitHub username from `https://github.com/username`, `@username`, or `username`.
pub fn parse_github_username(raw: &str) -> Result<String, RemoteError> {
    let trimmed = raw.trim().trim_end_matches('/').trim_start_matches('@');
    let candidate = if let Some(pos) = trimmed.find("github.com/") {
        trimmed[pos + "github.com/".len()..]
            .split('/')
            .next()
            .unwrap_or("")
    } else {
        trimmed.split('/').next().unwrap_or("")
    };
    let clean = candidate.trim();
    if clean.is_empty()
        || !clean
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(RemoteError::InvalidUrl(
            "Enter a valid GitHub username or profile URL (e.g. https://github.com/username)."
                .to_string(),
        ));
    }
    Ok(clean.to_string())
}

/// Discover repositories belonging to a GitHub profile (public without login, or private with token).
pub fn fetch_github_profile_repos(
    username_or_url: &str,
    token: Option<&str>,
) -> Result<Vec<ProfileRepoSummary>, RemoteError> {
    let username = parse_github_username(username_or_url)?;
    let fetcher = UreqFetcher::new();
    let url = format!(
        "https://api.github.com/users/{}/repos?per_page=100&sort=pushed",
        username
    );
    let resp = fetcher.get(&url, token)?;
    if resp.status == 404 {
        return Err(RemoteError::NotFoundOrDenied { status: 404 });
    }
    if resp.status == 403 || resp.status == 429 {
        return Err(RemoteError::RateLimited {
            remaining: resp
                .headers
                .get("x-ratelimit-remaining")
                .cloned()
                .unwrap_or_default(),
            limit: resp
                .headers
                .get("x-ratelimit-limit")
                .cloned()
                .unwrap_or_else(|| "60".to_string()),
        });
    }
    if resp.status >= 400 {
        return Err(RemoteError::Http {
            status: resp.status,
            message: format!("Failed to list repositories for '{}'", username),
        });
    }
    let items: Vec<serde_json::Value> = serde_json::from_str(&resp.body)
        .map_err(|e| RemoteError::Parse(format!("Invalid profile JSON: {}", e)))?;

    let repos = items
        .into_iter()
        .filter_map(|v| {
            let full_name = v.get("full_name")?.as_str()?.to_string();
            let name = v.get("name")?.as_str()?.to_string();
            let html_url = v.get("html_url")?.as_str()?.to_string();
            Some(ProfileRepoSummary {
                name,
                full_name,
                html_url,
                description: v
                    .get("description")
                    .and_then(|d| d.as_str())
                    .map(|s| s.to_string()),
                language: v
                    .get("language")
                    .and_then(|d| d.as_str())
                    .map(|s| s.to_string()),
                stargazers_count: v
                    .get("stargazers_count")
                    .and_then(|d| d.as_u64())
                    .unwrap_or(0),
                fork: v.get("fork").and_then(|d| d.as_bool()).unwrap_or(false),
                is_private: v.get("private").and_then(|d| d.as_bool()).unwrap_or(false),
                pushed_at: v
                    .get("pushed_at")
                    .and_then(|d| d.as_str())
                    .map(|s| s.to_string()),
            })
        })
        .collect();
    Ok(repos)
}

/// Strictly parse a GitHub repository URL (`https://github.com/owner/repo(.git)` or `git@github.com:owner/repo.git`).
pub fn parse_github_url(raw: &str) -> Result<(String, String), RemoteError> {
    let trimmed = raw.trim().trim_end_matches('/');
    let trimmed = trimmed.strip_suffix(".git").unwrap_or(trimmed);

    let after = if let Some(pos) = trimmed.find("github.com/") {
        &trimmed[pos + "github.com/".len()..]
    } else if let Some(pos) = trimmed.find("github.com:") {
        &trimmed[pos + "github.com:".len()..]
    } else {
        return Err(RemoteError::InvalidUrl(
            "Enter a valid GitHub URL such as https://github.com/owner/repository".to_string(),
        ));
    };

    let parts: Vec<&str> = after.split('/').filter(|p| !p.is_empty()).collect();
    if parts.len() < 2 {
        return Err(RemoteError::InvalidUrl(
            "URL must include both owner and repository name.".to_string(),
        ));
    }

    let owner = parts[0].trim();
    let repo = parts[1].split(['?', '#']).next().unwrap_or("").trim();
    if owner.is_empty() || repo.is_empty() {
        return Err(RemoteError::InvalidUrl(
            "Owner or repository name is missing.".to_string(),
        ));
    }
    Ok((owner.to_string(), repo.to_string()))
}

// Simple in-memory cache keyed by non-secret `owner/repo:year` with 5-minute TTL.
type CacheEntry = (Instant, RawRepositoryData, RemoteDiagnostics);
fn remote_cache() -> &'static Mutex<HashMap<String, CacheEntry>> {
    static CACHE: OnceLock<Mutex<HashMap<String, CacheEntry>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Fetch a GitHub repository's metadata and commit history via REST API WITHOUT cloning.
pub fn fetch_github_repository_data(
    repo_url: &str,
    year: i32,
    token: Option<&str>,
    max_pages: usize,
    cancel_flag: Option<Arc<AtomicBool>>,
) -> Result<(RawRepositoryData, RemoteDiagnostics), RemoteError> {
    let (owner, repo) = parse_github_url(repo_url)?;
    let cache_key = format!("{}/{}:{}", owner.to_lowercase(), repo.to_lowercase(), year);

    if token.map(|s| s.trim()).filter(|s| !s.is_empty()).is_none() {
        if let Ok(guard) = remote_cache().lock() {
            if let Some((at, data, diag)) = guard.get(&cache_key) {
                if at.elapsed() < Duration::from_secs(300) {
                    let mut cached_diag = diag.clone();
                    cached_diag.cache_hit = true;
                    return Ok((data.clone(), cached_diag));
                }
            }
        }
    }

    let fetcher = UreqFetcher::new();
    let (data, diag) =
        fetch_github_with_fetcher(&fetcher, repo_url, year, token, max_pages, cancel_flag)?;

    if token.map(|s| s.trim()).filter(|s| !s.is_empty()).is_none() {
        if let Ok(mut guard) = remote_cache().lock() {
            guard.insert(cache_key, (Instant::now(), data.clone(), diag.clone()));
        }
    }

    Ok((data, diag))
}

/// Core testable implementation of `RemoteRepositoryProvider` using any `HttpFetcher`.
pub fn fetch_github_with_fetcher<F: HttpFetcher>(
    fetcher: &F,
    repo_url: &str,
    year: i32,
    token: Option<&str>,
    max_pages: usize,
    cancel_flag: Option<Arc<AtomicBool>>,
) -> Result<(RawRepositoryData, RemoteDiagnostics), RemoteError> {
    let started = Instant::now();
    let (owner, repo) = parse_github_url(repo_url)?;
    let base = format!("https://api.github.com/repos/{}/{}", owner, repo);

    let mut diag = RemoteDiagnostics {
        provider: "github-rest-api".to_string(),
        owner: owner.clone(),
        repo: repo.clone(),
        ..Default::default()
    };

    let check_cancel = || -> Result<(), RemoteError> {
        if let Some(flag) = &cancel_flag {
            if flag.load(Ordering::Relaxed) {
                return Err(RemoteError::Cancelled);
            }
        }
        Ok(())
    };

    let record_headers = |resp: &HttpResponseData, d: &mut RemoteDiagnostics| {
        d.last_http_status = resp.status;
        if let Some(r) = resp.headers.get("x-ratelimit-remaining") {
            d.rate_limit_remaining = Some(r.clone());
        }
        if let Some(l) = resp.headers.get("x-ratelimit-limit") {
            d.rate_limit_limit = Some(l.clone());
        }
    };

    let handle_status = |resp: &HttpResponseData| -> Result<(), RemoteError> {
        if resp.status == 403 || resp.status == 429 {
            let rem = resp
                .headers
                .get("x-ratelimit-remaining")
                .cloned()
                .unwrap_or_default();
            if rem == "0" || resp.status == 429 {
                let reset_note = resp
                    .headers
                    .get("x-ratelimit-reset")
                    .and_then(|s| s.parse::<i64>().ok())
                    .map(|ts| {
                        let now = chrono::Utc::now().timestamp();
                        let mins = ((ts - now).max(60) + 59) / 60;
                        format!(" (resets in ~{} min)", mins)
                    })
                    .unwrap_or_default();
                return Err(RemoteError::RateLimited {
                    remaining: format!("0{}", reset_note),
                    limit: resp
                        .headers
                        .get("x-ratelimit-limit")
                        .cloned()
                        .unwrap_or_else(|| "60".to_string()),
                });
            }
        }
        if resp.status == 404 || resp.status == 401 {
            return Err(RemoteError::NotFoundOrDenied {
                status: resp.status,
            });
        }
        if resp.status >= 400 {
            let msg = serde_json::from_str::<serde_json::Value>(&resp.body)
                .ok()
                .and_then(|v| {
                    v.get("message")
                        .and_then(|m| m.as_str())
                        .map(|s| s.to_string())
                })
                .unwrap_or_else(|| "Unexpected API error".to_string());
            return Err(RemoteError::Http {
                status: resp.status,
                message: msg,
            });
        }
        Ok(())
    };

    // 1. GET /repos/{owner}/{repo}
    check_cancel()?;
    diag.endpoints_queried.push(base.clone());
    let repo_resp = fetcher.get(&base, token)?;
    record_headers(&repo_resp, &mut diag);
    handle_status(&repo_resp)?;

    let repo_json: serde_json::Value = serde_json::from_str(&repo_resp.body)
        .map_err(|e| RemoteError::Parse(format!("Invalid repo JSON: {}", e)))?;

    let default_branch = repo_json
        .get("default_branch")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let full_name = repo_json
        .get("full_name")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("{}/{}", owner, repo));

    let mut warnings = Vec::new();
    let repo_size = repo_json.get("size").and_then(|v| v.as_u64()).unwrap_or(0);
    let is_empty_hint = repo_size == 0;

    // Check if rate limit is already tight so we conserve quota for `/commits`
    let has_token = token.map(|s| s.trim()).filter(|s| !s.is_empty()).is_some();
    let remaining_num: u64 = diag
        .rate_limit_remaining
        .as_deref()
        .and_then(|s| s.parse().ok())
        .unwrap_or(60);
    let fetch_extras = has_token || remaining_num > 20;

    // 2. GET /repos/{owner}/{repo}/branches (skipped when unauthenticated quota is low)
    let branches: Vec<String> = if fetch_extras {
        check_cancel()?;
        let branches_url = format!("{}/branches?per_page=100", base);
        diag.endpoints_queried.push(branches_url.clone());
        match fetcher.get(&branches_url, token) {
            Ok(r) if r.status == 200 => serde_json::from_str::<Vec<serde_json::Value>>(&r.body)
                .unwrap_or_default()
                .into_iter()
                .filter_map(|b| {
                    b.get("name")
                        .and_then(|n| n.as_str())
                        .map(|s| s.to_string())
                })
                .collect(),
            _ => Vec::new(),
        }
    } else {
        Vec::new()
    };

    // 3. GET /repos/{owner}/{repo}/languages (skipped when unauthenticated quota is low)
    if fetch_extras {
        check_cancel()?;
        let langs_url = format!("{}/languages", base);
        diag.endpoints_queried.push(langs_url.clone());
        if let Ok(r) = fetcher.get(&langs_url, token) {
            if r.status == 200 {
                if let Ok(map) = serde_json::from_str::<HashMap<String, u64>>(&r.body) {
                    let mut sorted: Vec<(String, u64)> = map.into_iter().collect();
                    sorted.sort_by(|a, b| b.1.cmp(&a.1));
                    let top: Vec<String> = sorted.into_iter().take(5).map(|(k, _)| k).collect();
                    if !top.is_empty() {
                        diag.notes
                            .push(format!("GitHub languages: {}", top.join(", ")));
                    }
                }
            }
        }
    }

    // 4. GET /repos/{owner}/{repo}/contributors (only when token provided or ample quota)
    if has_token {
        check_cancel()?;
        let contrib_url = format!("{}/contributors?per_page=100", base);
        diag.endpoints_queried.push(contrib_url.clone());
        let _ = fetcher.get(&contrib_url, token);
    }

    // 5. GET /repos/{owner}/{repo}/commits with date filter, pagination & SHA deduplication
    let since = format!("{}-01-01T00:00:00Z", year);
    let until = format!("{}-12-31T23:59:59Z", year);
    let mut commits: Vec<RawCommit> = Vec::new();
    let mut seen_shas = HashSet::new();
    let cap_pages = max_pages.clamp(1, 20);

    for page in 1..=cap_pages {
        check_cancel()?;
        let commits_url = format!(
            "{}/commits?since={}&until={}&per_page=100&page={}",
            base, since, until, page
        );
        diag.endpoints_queried.push(commits_url.clone());
        let resp = fetcher.get(&commits_url, token)?;
        record_headers(&resp, &mut diag);

        // GitHub returns 409 Conflict for completely empty repositories
        if resp.status == 409 {
            warnings.push("Remote repository is empty (no commits yet).".to_string());
            break;
        }
        handle_status(&resp)?;

        let items: Vec<serde_json::Value> = serde_json::from_str(&resp.body).map_err(|e| {
            RemoteError::Parse(format!("Invalid commits JSON on page {}: {}", page, e))
        })?;

        diag.pages_fetched += 1;
        let page_len = items.len();
        diag.commits_retrieved += page_len;

        if page_len == 0 {
            break;
        }

        for item in items {
            let sha = match item.get("sha").and_then(|v| v.as_str()) {
                Some(s) if !s.is_empty() => s.to_string(),
                _ => continue,
            };
            if !seen_shas.insert(sha.clone()) {
                continue;
            }

            let commit_obj = item.get("commit").unwrap_or(&serde_json::Value::Null);
            let author_obj = commit_obj.get("author").unwrap_or(&serde_json::Value::Null);
            let committer_obj = commit_obj
                .get("committer")
                .unwrap_or(&serde_json::Value::Null);

            let date_str = author_obj
                .get("date")
                .or_else(|| committer_obj.get("date"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let author_ts = DateTime::parse_from_rfc3339(date_str)
                .map(|dt| dt.timestamp())
                .unwrap_or(0);
            if author_ts == 0 {
                continue;
            }

            let committer_ts = committer_obj
                .get("date")
                .and_then(|v| v.as_str())
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|dt| dt.timestamp())
                .unwrap_or(author_ts);

            let author_name = author_obj
                .get("name")
                .and_then(|v| v.as_str())
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
                .or_else(|| {
                    item.get("author")
                        .and_then(|a| a.get("login"))
                        .and_then(|l| l.as_str())
                })
                .unwrap_or("Unknown Author")
                .to_string();
            let author_email = author_obj
                .get("email")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();

            let committer_name = committer_obj
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or(&author_name)
                .to_string();
            let committer_email = committer_obj
                .get("email")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            let message = commit_obj
                .get("message")
                .and_then(|v| v.as_str())
                .unwrap_or("(no commit message)");
            let summary = message
                .lines()
                .next()
                .unwrap_or("(no commit message)")
                .trim()
                .to_string();

            let parent_count = item
                .get("parents")
                .and_then(|v| v.as_array())
                .map(|arr| arr.len())
                .unwrap_or(1);

            commits.push(RawCommit {
                short_hash: sha[..7.min(sha.len())].to_string(),
                hash: sha,
                repo_name: full_name.clone(),
                repo_path: format!("https://github.com/{}/{}", owner, repo),
                author_name,
                author_email,
                author_timestamp: author_ts,
                author_tz_offset_minutes: 0,
                committer_name,
                committer_email,
                committer_timestamp: committer_ts,
                summary,
                is_merge: parent_count > 1,
                parent_count,
                additions: 0,
                deletions: 0,
                files: Vec::new(),
            });
        }

        // Stop if fewer than 100 commits returned on this page (no next page)
        let has_next_link = resp
            .headers
            .get("link")
            .map(|l| l.contains("rel=\"next\""))
            .unwrap_or(page_len == 100);
        if page_len < 100 || !has_next_link {
            break;
        }
    }

    diag.unique_commits = commits.len();
    diag.response_time_ms = started.elapsed().as_millis() as u64;
    diag.notes.push(
        "Analyzed remotely via GitHub REST API without cloning. Per-file line diffs require local read-only Git history."
            .to_string(),
    );

    let data = RawRepositoryData {
        name: full_name,
        path: format!("https://github.com/{}/{}", owner, repo),
        is_empty: commits.is_empty() && is_empty_hint,
        is_shallow: false,
        is_bare: false,
        default_branch,
        branches,
        tags: Vec::new(),
        commits,
        warnings,
    };

    Ok((data, diag))
}

#[cfg(test)]
mod tests {
    use super::*;

    struct MockFetcher {
        responses: HashMap<String, HttpResponseData>,
    }

    impl HttpFetcher for MockFetcher {
        fn get(&self, url: &str, _token: Option<&str>) -> Result<HttpResponseData, RemoteError> {
            let mut keys: Vec<&String> = self.responses.keys().collect();
            keys.sort_by(|a, b| b.len().cmp(&a.len()));
            for needle in keys {
                if url.contains(needle.as_str()) {
                    return Ok(self.responses[needle].clone());
                }
            }
            Ok(HttpResponseData {
                status: 404,
                body: r#"{"message":"Not Found"}"#.to_string(),
                headers: HashMap::new(),
            })
        }
    }

    fn resp(status: u16, body: &str, headers: Vec<(&str, &str)>) -> HttpResponseData {
        HttpResponseData {
            status,
            body: body.to_string(),
            headers: headers
                .into_iter()
                .map(|(k, v)| (k.to_lowercase(), v.to_string()))
                .collect(),
        }
    }

    #[test]
    fn parses_github_urls_with_and_without_git_suffix() {
        assert_eq!(
            parse_github_url("https://github.com/owner/repo.git").unwrap(),
            ("owner".into(), "repo".into())
        );
        assert_eq!(
            parse_github_url("https://github.com/owner/repo/").unwrap(),
            ("owner".into(), "repo".into())
        );
        assert_eq!(
            parse_github_url("git@github.com:org/lib.git").unwrap(),
            ("org".into(), "lib".into())
        );
        assert!(parse_github_url("https://example.com/owner/repo").is_err());
    }

    #[test]
    fn paginates_beyond_100_commits_and_deduplicates_shas() {
        let mut page1 = Vec::new();
        for i in 0..100 {
            page1.push(format!(
                r#"{{"sha":"sha-{i:04}","commit":{{"author":{{"name":"Alice","email":"a@e.com","date":"2026-06-01T12:00:00Z"}},"message":"c{i}"}},"parents":[{{"sha":"p"}}]}}"#
            ));
        }
        // Page 2 includes 1 duplicate SHA from page 1 + 1 commit missing author name
        let page2 = format!(
            r#"[{{"sha":"sha-0001","commit":{{"author":{{"name":"Alice","email":"a@e.com","date":"2026-06-01T12:00:00Z"}},"message":"dup"}},"parents":[]}},
               {{"sha":"sha-0101","commit":{{"author":{{"name":"","email":"","date":"2026-06-02T12:00:00Z"}},"message":"anon"}},"author":null,"parents":[]}}]"#
        );

        let mut map = HashMap::new();
        map.insert("repos/o/r/commits?since=2026-01-01T00:00:00Z&until=2026-12-31T23:59:59Z&per_page=100&page=1".into(), resp(200, &format!("[{}]", page1.join(",")), vec![("x-ratelimit-remaining", "58"), ("link", "<next>; rel=\"next\"")]));
        map.insert("repos/o/r/commits?since=2026-01-01T00:00:00Z&until=2026-12-31T23:59:59Z&per_page=100&page=2".into(), resp(200, &page2, vec![("x-ratelimit-remaining", "57")]));
        map.insert(
            "repos/o/r/branches".into(),
            resp(200, r#"[{"name":"main"}]"#, vec![]),
        );
        map.insert(
            "repos/o/r/languages".into(),
            resp(200, r#"{"Rust":1200}"#, vec![]),
        );
        map.insert(
            "repos/o/r/contributors".into(),
            resp(200, r#"[{"login":"alice"}]"#, vec![]),
        );
        map.insert(
            "repos/o/r".into(),
            resp(
                200,
                r#"{"full_name":"o/r","default_branch":"main","size":10}"#,
                vec![],
            ),
        );

        let (data, diag) = fetch_github_with_fetcher(
            &MockFetcher { responses: map },
            "https://github.com/o/r",
            2026,
            None,
            5,
            None,
        )
        .unwrap();
        assert_eq!(diag.pages_fetched, 2);
        assert_eq!(diag.commits_retrieved, 102);
        assert_eq!(diag.unique_commits, 101);
        assert_eq!(data.commits.len(), 101);
        assert_eq!(data.commits[100].author_name, "Unknown Author");
    }

    #[test]
    fn handles_empty_repo_and_rate_limits_explicitly() {
        let mut empty_map = HashMap::new();
        empty_map.insert(
            "repos/o/empty/commits".into(),
            resp(409, r#"{"message":"Git Repository is empty."}"#, vec![]),
        );
        empty_map.insert(
            "repos/o/empty".into(),
            resp(200, r#"{"full_name":"o/empty","size":0}"#, vec![]),
        );
        let (data, _) = fetch_github_with_fetcher(
            &MockFetcher {
                responses: empty_map,
            },
            "https://github.com/o/empty",
            2026,
            None,
            3,
            None,
        )
        .unwrap();
        assert!(data.is_empty);

        let mut rl_map = HashMap::new();
        rl_map.insert(
            "repos/o/rl".into(),
            resp(
                403,
                r#"{"message":"API rate limit exceeded"}"#,
                vec![("x-ratelimit-remaining", "0"), ("x-ratelimit-limit", "60")],
            ),
        );
        let err = fetch_github_with_fetcher(
            &MockFetcher { responses: rl_map },
            "https://github.com/o/rl",
            2026,
            None,
            3,
            None,
        )
        .unwrap_err();
        assert!(matches!(err, RemoteError::RateLimited { .. }));
    }
}
