use anyhow::{Context, Result};
use chrono::Datelike;
use clap::{Parser, Subcommand, ValueEnum};
use export_engine::export_report;
use git_engine::{extract_repository_data, ExtractOptions};
use report_engine::build_wrapped_report;
use repository_discovery::{discover_repositories, validate_repository};
use shared_models::{
    ExportAspectRatio, ExportFormat, ExportPrivacyOptions, ExportRequest, ExportScope,
};
use std::path::{Path, PathBuf};

#[derive(Parser)]
#[command(
    name = "git-wrapped",
    version,
    about = "Git Wrapped — Your year in code (local-first CLI powered by the core Rust engine)"
)]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Analyze one repository or a folder containing multiple Git repositories.
    Analyze {
        /// Path to a Git repository or parent directory containing repositories.
        path: PathBuf,
        /// Target reporting year (defaults to current year).
        #[arg(long)]
        year: Option<i32>,
        /// Include merge commits in statistics.
        #[arg(long, default_value_t = false)]
        include_merges: bool,
        /// Timezone offset east of UTC in minutes (e.g., 330 for IST, -300 for EST).
        #[arg(long)]
        tz_offset: Option<i32>,
        /// Output full JSON instead of a formatted summary.
        #[arg(long, default_value_t = false)]
        json: bool,
    },
    /// Discover and list Git repositories inside a folder.
    List {
        /// Directory to scan (defaults to current directory).
        #[arg(default_value = ".")]
        path: PathBuf,
        /// Maximum recursive folder depth.
        #[arg(long, default_value_t = 4)]
        depth: usize,
    },
    /// Export an annual report to json, svg, or pdf.
    Export {
        /// Path to a Git repository or parent directory containing repositories.
        path: PathBuf,
        /// Target reporting year.
        #[arg(long)]
        year: Option<i32>,
        /// Output format.
        #[arg(long, value_enum, default_value_t = CliFormat::Json)]
        format: CliFormat,
        /// Output file path.
        #[arg(short, long)]
        output: Option<PathBuf>,
        /// Hide repository names in the exported output.
        #[arg(long, default_value_t = false)]
        hide_repos: bool,
        /// Hide author identities in the exported output.
        #[arg(long, default_value_t = false)]
        hide_authors: bool,
        /// Hide file paths in the exported output.
        #[arg(long, default_value_t = false)]
        hide_paths: bool,
        /// Theme for SVG export (dark or light).
        #[arg(long, default_value = "dark")]
        theme: String,
    },
}

#[derive(Clone, ValueEnum)]
enum CliFormat {
    Json,
    Svg,
    Pdf,
}

fn main() -> Result<()> {
    let cli = Cli::parse();
    let local_tz = chrono::Local::now().offset().local_minus_utc() / 60;
    let current_year = chrono::Local::now().year();

    match cli.command {
        Commands::List { path, depth } => {
            let repos = discover_repositories(&path, depth);
            if repos.is_empty() {
                println!("No Git repositories found in {}", path.display());
                return Ok(());
            }
            println!("Found {} repository(ies):\n", repos.len());
            for r in repos {
                let branch = r.default_branch.as_deref().unwrap_or("(no branch)");
                let status = if r.is_empty {
                    "empty"
                } else if r.is_shallow {
                    "shallow"
                } else {
                    "ok"
                };
                println!("  • {}  [{} | {}]  {}", r.name, branch, status, r.path);
            }
        }
        Commands::Analyze {
            path,
            year,
            include_merges,
            tz_offset,
            json,
        } => {
            let target_year = year.unwrap_or(current_year);
            let tz = tz_offset.unwrap_or(local_tz);
            let report = run_report(&path, target_year, tz, include_merges)?;
            if json {
                println!("{}", serde_json::to_string_pretty(&report)?);
            } else {
                print_summary(&report);
            }
        }
        Commands::Export {
            path,
            year,
            format,
            output,
            hide_repos,
            hide_authors,
            hide_paths,
            theme,
        } => {
            let target_year = year.unwrap_or(current_year);
            let report = run_report(&path, target_year, local_tz, false)?;
            let (fmt, ext) = match format {
                CliFormat::Json => (ExportFormat::Json, "json"),
                CliFormat::Svg => (ExportFormat::Svg, "svg"),
                CliFormat::Pdf => (ExportFormat::Pdf, "pdf"),
            };
            let out_path = output
                .unwrap_or_else(|| PathBuf::from(format!("git-wrapped-{}.{}", target_year, ext)));
            let res = export_report(
                &report,
                &ExportRequest {
                    report_id: Some(report.id.clone()),
                    output_path: out_path.to_string_lossy().to_string(),
                    format: fmt,
                    scope: ExportScope::FullReport,
                    aspect_ratio: ExportAspectRatio::Landscape16x9,
                    theme,
                    privacy: ExportPrivacyOptions {
                        hide_repo_names: hide_repos,
                        hide_emails: true,
                        hide_authors,
                        hide_file_paths: hide_paths,
                        show_branding: true,
                    },
                    card_data_url: None,
                },
            )?;
            println!(
                "Exported {} ({} bytes, verified: {}) -> {}",
                res.format.to_uppercase(),
                res.bytes_written,
                res.verified,
                res.output_path
            );
        }
    }

    Ok(())
}

fn run_report(
    path: &Path,
    year: i32,
    tz_offset_minutes: i32,
    include_merges: bool,
) -> Result<shared_models::WrappedReport> {
    let validation = validate_repository(path);
    let repo_paths: Vec<PathBuf> = if validation.is_valid {
        vec![PathBuf::from(&validation.path)]
    } else {
        discover_repositories(path, 4)
            .into_iter()
            .filter(|r| r.is_valid)
            .map(|r| PathBuf::from(r.path))
            .collect()
    };

    if repo_paths.is_empty() {
        anyhow::bail!("No valid Git repositories found at '{}'", path.display());
    }

    let min_ts = chrono::NaiveDate::from_ymd_opt(year - 1, 1, 1)
        .and_then(|d| d.and_hms_opt(0, 0, 0))
        .map(|dt| dt.and_utc().timestamp() - 86_400);
    let max_ts = chrono::NaiveDate::from_ymd_opt(year, 12, 31)
        .and_then(|d| d.and_hms_opt(23, 59, 59))
        .map(|dt| dt.and_utc().timestamp() + 86_400);

    let opts = ExtractOptions {
        min_timestamp: min_ts,
        max_timestamp: max_ts,
        max_commits: None,
        include_diffs: true,
        cancel_flag: None,
    };

    let mut raw_repos = Vec::with_capacity(repo_paths.len());
    for p in &repo_paths {
        let data = extract_repository_data(p, &opts, |_, _| {})
            .with_context(|| format!("Failed to analyze '{}'", p.display()))?;
        raw_repos.push(data);
    }

    let sign = if tz_offset_minutes >= 0 { "+" } else { "-" };
    let abs = tz_offset_minutes.abs();
    let tz_label = format!("UTC{}{:02}:{:02}", sign, abs / 60, abs % 60);

    Ok(build_wrapped_report(
        &raw_repos,
        year,
        tz_offset_minutes,
        &tz_label,
        include_merges,
        None,
        true,
    ))
}

fn print_summary(report: &shared_models::WrappedReport) {
    let g = &report.analytics.general;
    let a = &report.analytics.activity;
    println!("\n  Git Wrapped {} — Your year in code", report.year);
    println!("  {}", "=".repeat(44));
    println!("  Persona:           {}", report.developer_persona);
    println!("  Repositories:      {}", g.total_repositories);
    println!("  Total commits:     {}", g.total_commits);
    println!("  Active days:       {}", g.active_days);
    println!("  Longest streak:    {} day(s)", a.longest_streak.length);
    println!(
        "  Lines changed:     +{} / -{} (net {})",
        g.total_additions, g.total_deletions, g.net_line_changes
    );
    if let Some(m) = &a.most_active_month {
        println!("  Most active month: {} ({} commits)", m.label, m.commits);
    }
    if !report.analytics.languages.is_empty() {
        let langs: Vec<_> = report
            .analytics
            .languages
            .iter()
            .take(5)
            .map(|l| format!("{} ({:.1}%)", l.language, l.percentage))
            .collect();
        println!("  Top languages:     {}", langs.join(", "));
    }
    let unlocked = report.achievements.iter().filter(|x| x.unlocked).count();
    println!(
        "  Achievements:      {} / {} unlocked",
        unlocked,
        report.achievements.len()
    );
    println!();
}
