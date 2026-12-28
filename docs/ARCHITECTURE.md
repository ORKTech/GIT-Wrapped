# Git Wrapped Architecture

## Overview

Git Wrapped uses a strict separation between the **platform-independent Rust core**, the **Tauri 2 desktop shell**, the **standalone CLI**, and the **React/TypeScript frontend**.

```
React + TypeScript Frontend (src/)
        │  typed invoke() / events
        ▼
Tauri 2 Desktop Host (src-tauri/)  ── SQLite (rusqlite bundled)
        │
        ▼
Core Rust Workspace (crates/)
  ├── shared-models
  ├── repository-discovery
  ├── git-engine            (read-only libgit2)
  ├── analytics-engine      (metrics + language detection)
  ├── achievements-engine   (12 deterministic rules)
  ├── report-engine         (WrappedReport + persona + slides)
  └── export-engine         (JSON, SVG, PNG, pure-Rust PDF)
        ▲
        │
CLI Binary (crates/cli/)
```

## Key Design Decisions

1. **No duplicated analytics logic:** Both the desktop app and the `git-wrapped` CLI call the exact same crates.
2. **Compact frontend payloads:** Commit traversal happens in Rust; the frontend receives aggregated `WrappedReport` DTOs instead of loading every commit into memory.
3. **Timezone correctness:** Commit author timestamps are shifted to the user's configured timezone offset before bucketing by year, month, day, weekday, and hour.
4. **Pure-Rust PDF export:** Generates valid PDF 1.4 documents without requiring external headless browsers or system print drivers.
5. **macOS Signing & Notarization:** Production macOS releases require an Apple Developer ID certificate and `xcrun notarytool` credentials configured as repository secrets (`APPLE_CERTIFICATE`, `APPLE_ID`, etc.). Never commit secrets to the repository.
