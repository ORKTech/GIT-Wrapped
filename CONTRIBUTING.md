# Contributing to Git Wrapped

Thank you for helping improve Git Wrapped!

## Getting Started

1. Fork and clone the repository.
2. Install Rust (stable), Node.js LTS, and `pnpm`.
3. Install frontend dependencies with `pnpm install`.
4. Verify your environment:
   ```bash
   cargo test --workspace
   pnpm typecheck
   pnpm test
   ```

## Guidelines

- Keep all Git analysis **strictly read-only** and offline.
- Keep core business logic in the `crates/` workspace rather than duplicating it in the frontend or CLI.
- Add unit tests for new analytics metrics, achievement rules, or discovery behavior.
- Never commit secrets, personal repository data, or signing certificates.
- Keep Tauri capabilities minimal.

## Pull Requests

1. Create a feature branch from `main`.
2. Make focused, well-tested changes.
3. Run `cargo fmt --check`, `cargo clippy`, `cargo test --workspace`, `pnpm typecheck`, and `pnpm test`.
4. Open a pull request describing what changed and how it was verified.
