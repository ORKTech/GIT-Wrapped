$ErrorActionPreference = "Stop"

Write-Host "=== Git Wrapped Build Script (Windows) ===" -ForegroundColor Cyan

# Ensure cargo & node are available
$env:PATH = "$env:USERPROFILE\.cargo\bin;C:\Program Files\nodejs;$env:APPDATA\npm;$env:PATH"

Write-Host "1. Running Rust core tests..." -ForegroundColor Yellow
cargo test --workspace --exclude git-wrapped-desktop

Write-Host "2. Running frontend typecheck, tests & build..." -ForegroundColor Yellow
pnpm typecheck
pnpm test
pnpm build

Write-Host "3. Building CLI release binary..." -ForegroundColor Yellow
cargo build --release --package git-wrapped-cli

New-Item -ItemType Directory -Force -Path "dist\cli","dist\windows","dist\macos","dist\linux" | Out-Null
Copy-Item -Force "target\release\git-wrapped.exe" "dist\cli\git-wrapped.exe"

Write-Host "4. Building Tauri desktop app & Windows installers..." -ForegroundColor Yellow
pnpm tauri build

if (Test-Path "target\release\bundle\nsis") {
    Copy-Item -Force "target\release\bundle\nsis\*.exe" "dist\windows\"
}
if (Test-Path "target\release\bundle\msi") {
    Copy-Item -Force "target\release\bundle\msi\*.msi" "dist\windows\"
}
if (Test-Path "target\release\git-wrapped-desktop.exe") {
    Copy-Item -Force "target\release\git-wrapped-desktop.exe" "dist\windows\Git-Wrapped-portable.exe"
}

Write-Host "Done! Artifacts copied to dist\" -ForegroundColor Green
