#!/usr/bin/env bash
set -euo pipefail

echo "=== Git Wrapped Build Script (macOS / Linux) ==="

echo "1. Running Rust core tests..."
cargo test --workspace --exclude git-wrapped-desktop

echo "2. Running frontend typecheck, tests & build..."
pnpm typecheck
pnpm test
pnpm build

echo "3. Building CLI release binary..."
cargo build --release --package git-wrapped-cli

mkdir -p dist/cli dist/windows dist/macos dist/linux
cp target/release/git-wrapped dist/cli/git-wrapped

echo "4. Building Tauri desktop app & installers..."
pnpm tauri build

echo "Done! Check target/release/bundle/ and dist/cli/"
