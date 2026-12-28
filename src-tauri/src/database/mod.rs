use rusqlite::{params, Connection};
use shared_models::{RawRepositoryData, ReportSummary, RepositoryInfo, UserPreferences, WrappedReport};
use std::fs;
use std::path::Path;
use std::sync::Mutex;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum DbError {
    #[error("SQLite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("JSON serialization error: {0}")]
    Json(#[from] serde_json::Error),
}

const CURRENT_SCHEMA_VERSION: i32 = 1;

pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    /// Open SQLite database with automatic directory creation, corruption recovery, and migrations.
    pub fn open(path: &Path) -> Result<Self, DbError> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }

        let conn = match Connection::open(path) {
            Ok(c) => {
                // Verify integrity quickly
                let ok: Result<String, _> = c.query_row("PRAGMA quick_check;", [], |r| r.get(0));
                if ok.as_deref() != Ok("ok") {
                    drop(c);
                    let backup = path.with_extension("db.corrupt.bak");
                    let _ = fs::rename(path, backup);
                    Connection::open(path)?
                } else {
                    c
                }
            }
            Err(_) => {
                let backup = path.with_extension("db.corrupt.bak");
                let _ = fs::rename(path, backup);
                Connection::open(path)?
            }
        };

        let _ = conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.migrate()?;
        Ok(db)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, DbError> {
        let conn = Connection::open_in_memory()?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.migrate()?;
        Ok(db)
    }

    fn migrate(&self) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let version: i32 = conn
            .query_row("PRAGMA user_version;", [], |r| r.get(0))
            .unwrap_or(0);

        if version < 1 {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS preferences (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    payload TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS repositories (
                    id TEXT PRIMARY KEY,
                    path TEXT NOT NULL UNIQUE,
                    name TEXT NOT NULL,
                    payload TEXT NOT NULL,
                    excluded INTEGER NOT NULL DEFAULT 0,
                    selected INTEGER NOT NULL DEFAULT 1,
                    last_analyzed_at TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS reports (
                    id TEXT PRIMARY KEY,
                    year INTEGER NOT NULL,
                    created_at TEXT NOT NULL,
                    summary_json TEXT NOT NULL,
                    report_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS achievement_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_id TEXT NOT NULL,
                    achievement_id TEXT NOT NULL,
                    year INTEGER NOT NULL,
                    unlocked_at TEXT NOT NULL,
                    FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_reports_year ON reports(year);
                CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);
                ",
            )?;
            conn.pragma_update(None, "user_version", CURRENT_SCHEMA_VERSION)?;
        }

        // Always ensure remote_cache exists even on existing v1 databases
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS remote_cache (
                cache_key TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                year INTEGER NOT NULL,
                payload TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );",
        )?;

        Ok(())
    }

    pub fn get_preferences(&self) -> Result<UserPreferences, DbError> {
        let conn = self.conn.lock().unwrap();
        let res: Result<String, rusqlite::Error> =
            conn.query_row("SELECT payload FROM preferences WHERE id = 1", [], |r| {
                r.get(0)
            });
        match res {
            Ok(json) => Ok(serde_json::from_str(&json).unwrap_or_default()),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(UserPreferences::default()),
            Err(e) => Err(DbError::Sqlite(e)),
        }
    }

    pub fn save_preferences(&self, prefs: &UserPreferences) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let json = serde_json::to_string(prefs)?;
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO preferences (id, payload, updated_at) VALUES (1, ?1, ?2)
             ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at",
            params![json, now],
        )?;
        Ok(())
    }

    pub fn list_repositories(&self) -> Result<Vec<RepositoryInfo>, DbError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT payload FROM repositories ORDER BY LOWER(name) ASC",
        )?;
        let rows = stmt.query_map([], |r| r.get::<_, String>(0))?;
        let mut out = Vec::new();
        for row in rows.flatten() {
            if let Ok(info) = serde_json::from_str::<RepositoryInfo>(&row) {
                out.push(info);
            }
        }
        Ok(out)
    }

    pub fn upsert_repository(&self, repo: &RepositoryInfo) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        let json = serde_json::to_string(repo)?;
        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO repositories (id, path, name, payload, excluded, selected, last_analyzed_at, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(path) DO UPDATE SET
               name = excluded.name,
               payload = excluded.payload,
               excluded = excluded.excluded,
               selected = excluded.selected,
               last_analyzed_at = excluded.last_analyzed_at",
            params![
                repo.id,
                repo.path,
                repo.name,
                json,
                repo.excluded as i32,
                repo.selected as i32,
                repo.last_analyzed_at,
                now
            ],
        )?;
        Ok(())
    }

    pub fn update_repository_flags(
        &self,
        path: &str,
        excluded: bool,
        selected: bool,
    ) -> Result<Option<RepositoryInfo>, DbError> {
        let existing = {
            let conn = self.conn.lock().unwrap();
            let res: Result<String, rusqlite::Error> = conn.query_row(
                "SELECT payload FROM repositories WHERE path = ?1",
                params![path],
                |r| r.get(0),
            );
            match res {
                Ok(json) => serde_json::from_str::<RepositoryInfo>(&json).ok(),
                Err(_) => None,
            }
        };

        if let Some(mut info) = existing {
            info.excluded = excluded;
            info.selected = selected;
            self.upsert_repository(&info)?;
            Ok(Some(info))
        } else {
            Ok(None)
        }
    }

    pub fn mark_repositories_analyzed(&self, paths: &[String]) -> Result<(), DbError> {
        let now = chrono::Utc::now().to_rfc3339();
        let existing = self.list_repositories()?;
        for mut repo in existing {
            if paths.iter().any(|p| p.eq_ignore_ascii_case(&repo.path)) {
                repo.last_analyzed_at = Some(now.clone());
                self.upsert_repository(&repo)?;
            }
        }
        Ok(())
    }

    pub fn remove_repository(&self, path: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM repositories WHERE path = ?1", params![path])?;
        Ok(())
    }

    pub fn save_report(&self, report: &WrappedReport) -> Result<(), DbError> {
        let summary = report_engine::to_summary(report);
        let summary_json = serde_json::to_string(&summary)?;
        let report_json = serde_json::to_string(report)?;
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO reports (id, year, created_at, summary_json, report_json)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                report.id,
                report.year,
                report.created_at,
                summary_json,
                report_json
            ],
        )?;
        for ach in &report.achievements {
            if ach.unlocked {
                conn.execute(
                    "INSERT INTO achievement_history (report_id, achievement_id, year, unlocked_at)
                     VALUES (?1, ?2, ?3, ?4)",
                    params![report.id, ach.id, report.year, report.created_at],
                )?;
            }
        }
        Ok(())
    }

    pub fn list_report_history(&self) -> Result<Vec<ReportSummary>, DbError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt =
            conn.prepare("SELECT summary_json FROM reports ORDER BY created_at DESC LIMIT 100")?;
        let rows = stmt.query_map([], |r| r.get::<_, String>(0))?;
        let mut out = Vec::new();
        for row in rows.flatten() {
            if let Ok(summary) = serde_json::from_str::<ReportSummary>(&row) {
                out.push(summary);
            }
        }
        Ok(out)
    }

    pub fn get_report(&self, id: &str) -> Result<Option<WrappedReport>, DbError> {
        let conn = self.conn.lock().unwrap();
        let res: Result<String, rusqlite::Error> = conn.query_row(
            "SELECT report_json FROM reports WHERE id = ?1",
            params![id],
            |r| r.get(0),
        );
        match res {
            Ok(json) => Ok(Some(serde_json::from_str(&json)?)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(DbError::Sqlite(e)),
        }
    }

    pub fn get_latest_report(&self) -> Result<Option<WrappedReport>, DbError> {
        let conn = self.conn.lock().unwrap();
        let res: Result<String, rusqlite::Error> = conn.query_row(
            "SELECT report_json FROM reports ORDER BY created_at DESC LIMIT 1",
            [],
            |r| r.get(0),
        );
        match res {
            Ok(json) => Ok(Some(serde_json::from_str(&json)?)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(DbError::Sqlite(e)),
        }
    }

    pub fn delete_report(&self, id: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM reports WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn save_remote_raw_data(
        &self,
        url: &str,
        year: i32,
        data: &RawRepositoryData,
    ) -> Result<(), DbError> {
        let key = format!("{}::{}", url.trim().to_lowercase(), year);
        let json = serde_json::to_string(data)?;
        let now = chrono::Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO remote_cache (cache_key, url, year, payload, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at",
            params![key, url, year, json, now],
        )?;
        Ok(())
    }

    pub fn get_remote_raw_data(
        &self,
        url: &str,
        year: i32,
    ) -> Result<Option<RawRepositoryData>, DbError> {
        let key = format!("{}::{}", url.trim().to_lowercase(), year);
        let conn = self.conn.lock().unwrap();
        let res: Result<String, rusqlite::Error> = conn.query_row(
            "SELECT payload FROM remote_cache WHERE cache_key = ?1",
            params![key],
            |r| r.get(0),
        );
        match res {
            Ok(json) => Ok(serde_json::from_str(&json).ok()),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(DbError::Sqlite(e)),
        }
    }

    pub fn clear_all_data(&self) -> Result<(), DbError> {
        let conn = self.conn.lock().unwrap();
        conn.execute_batch(
            "DELETE FROM achievement_history;
             DELETE FROM reports;
             DELETE FROM repositories;
             DELETE FROM remote_cache;
             DELETE FROM preferences;",
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preferences_roundtrip() {
        let db = Database::open_in_memory().unwrap();
        let mut prefs = UserPreferences::default();
        prefs.theme = "light".into();
        prefs.onboarding_completed = true;
        db.save_preferences(&prefs).unwrap();
        let loaded = db.get_preferences().unwrap();
        assert_eq!(loaded.theme, "light");
        assert!(loaded.onboarding_completed);
    }
}
