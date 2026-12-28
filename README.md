# Git Wrapped

> **Your year in code.**

![Git Wrapped Logo](assets/logo.svg)

Git Wrapped is an open-source, **local-first** developer analytics desktop application that turns your local Git repositories and GitHub profile history into an interactive annual story, informative summary posters, custom 4K wallpapers, and downloadable report bundles.

No account required. No cloud uploads of your source code. Zero telemetry.

![Git Wrapped Layout Preview (illustrative sample numbers)](docs/screenshots/overview-preview.svg)

## Previews

> _All previews below use illustrative sample numbers to showcase the real export layout systems. Replace them with your own exported assets anytime._

### Master Summary Poster
![Master Summary Poster Preview](docs/screenshots/master-summary-preview.svg)

### Data-Driven Desktop Wallpaper (`Developer Dashboard` — 10 Collections / 30 Designs)
![Desktop Wallpaper Preview](docs/screenshots/wallpaper-atlas-preview.svg)

### Social Story Sequence & Themes
![Social Story Themes Preview](docs/screenshots/social-story-preview.svg)

---

## Highlights

- **Wrapped Story Presentation Mode** — Full-screen, animated annual report with up to 14 editorial slides, slide navigation drawer, replay control, keyboard navigation (`←` / `→` / `Space` / `Esc`), reduced-motion mode, human-style narrative copy, and transparent developer personality reasoning.
- **Export Studio** — Standalone, recomposed social media templates (not screenshots!) across:
  - **Formats:** PNG, JPEG, SVG, multi-page PDF 1.4, and batch **ZIP bundle** of all 14 cards.
  - **Quality:** 1x, 2x, and 3x high-DPI rendering.
  - **10 Aspect Ratios:** Instagram Post (1:1), Instagram Portrait (4:5), Instagram Story (9:16), LinkedIn Post (1:1), LinkedIn Landscape (1.91:1), X Post (16:9), Phone Wallpaper (9:19.5), Desktop Wallpaper (16:9), Ultrawide Wallpaper (21:9), and A4 Report.
  - **14 Individual Cards:** My Year in Code, Total Commits, Most Productive Month, Longest Coding Streak, Most Active Weekday, Commit Activity Heatmap, Programming Languages, Repository Breakdown, Contribution Summary, Biggest Project, Developer Personality, Achievements, Year-over-Year Comparison, and Final Year Summary.
  - **10 Creative Themes:** Midnight, Aurora, Cyberpunk, Editorial, Terminal, Monochrome, Retro Computing, Solarized, Glass, and Paper.
  - **Privacy Controls:** Hide repository names, emails, author identities, file paths, branding, and toggle RK_TechPulse creator credit before exporting.
- **Wallpaper Studio** — Dedicated desktop, ultrawide, and mobile wallpaper generator with **8 layouts** (Minimal Statistics, Developer Dashboard, Dark Futuristic, Gradient Abstract, Git Heatmap, Minimal Typography, Terminal Inspired, Data Art), **6 preset resolutions** (up to 4K UHD & Ultrawide) + custom dimensions, desktop icon/taskbar safe areas, and left/center/right alignment.
- **Online Repository Import** — Import public **GitHub repositories**, discover & select repos from a **GitHub profile**, clone **GitLab** or generic `https://` / `ssh://` / `git@` URLs with hooks and symlinks disabled (`core.hooksPath` nulled), progress updates, cancellation, and managed temporary storage cleanup.
- **Read-Only Rust Git & Analytics Engine** — Built with `git2` (`libgit2`), timezone-aware author timestamp bucketing, merge commit toggle, cross-repo commit hash deduplication, rename/binary handling, file extension stats, and 12 deterministic achievements.
- **Shared Rust CLI** — Includes `git-wrapped` CLI built on the exact same core crates.

## Supported Platforms

| Platform | Packaging | Status |
| --- | --- | --- |
| Windows 10 / 11 (x86_64) | NSIS / MSI / Portable / CLI | Built and verified locally |
| macOS (Apple Silicon) | DMG / CLI | CI workflow configured (unverified locally) |
| Linux (x86_64) | AppImage / `.deb` / CLI | CI workflow configured (unverified locally) |

## Development & Build Commands

```bash
# Install dependencies
pnpm install

# Run Rust core tests
cargo test --workspace --exclude git-wrapped-desktop

# Run frontend typecheck, tests & production build
pnpm typecheck
pnpm test
pnpm build

# Build CLI binary
cargo build --release --package git-wrapped-cli

# Build Tauri desktop app & installers
pnpm tauri build
```

## Privacy & Security

- All Git analysis runs locally and read-only on your machine.
- Online clones disable Git hooks and symlinks automatically and never store plaintext tokens.
- Export redaction strips emails, repo names, and author identities per your preferences (including PDF metadata).

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)

## License

MIT — see [LICENSE](LICENSE).
