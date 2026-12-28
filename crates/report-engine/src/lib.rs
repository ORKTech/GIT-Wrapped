use achievements_engine::evaluate_achievements;
use analytics_engine::compute_analytics;
use shared_models::{
    AnalyticsResult, RawRepositoryData, ReportSummary, WrappedReport, WrappedSlideDescriptor,
    YearComparison,
};

/// Build a complete `WrappedReport` from raw extracted repository data.
pub fn build_wrapped_report(
    repos: &[RawRepositoryData],
    year: i32,
    timezone_offset_minutes: i32,
    timezone_label: &str,
    include_merges: bool,
    author_filter: Option<&str>,
    compare_previous_year: bool,
) -> WrappedReport {
    let analytics = compute_analytics(
        repos,
        year,
        timezone_offset_minutes,
        timezone_label,
        include_merges,
        author_filter,
    );

    let comparison = if compare_previous_year {
        let prev = compute_analytics(
            repos,
            year - 1,
            timezone_offset_minutes,
            timezone_label,
            include_merges,
            author_filter,
        );
        if prev.general.total_commits > 0 {
            Some(build_comparison(&analytics, &prev))
        } else {
            None
        }
    } else {
        None
    };

    let achievements = evaluate_achievements(&analytics);
    let (persona, persona_desc, persona_reasons) = derive_persona(&analytics);
    let (narrative_headline, peak_month_narrative) = build_narratives(&analytics);
    let slides = build_slides(&analytics, comparison.as_ref(), &achievements);
    let repo_paths = repos.iter().map(|r| r.path.clone()).collect();
    let repo_names = repos.iter().map(|r| r.name.clone()).collect();

    let top_lang = analytics
        .languages
        .first()
        .map(|l| l.language.clone())
        .unwrap_or_else(|| "Mixed".to_string());

    let share_summary = format!(
        "My {} in Code: {} commits across {} repos, {} active days, {}-day streak. Top language: {}. ({}) — Git Wrapped",
        year,
        analytics.general.total_commits,
        analytics.general.total_repositories,
        analytics.general.active_days,
        analytics.activity.longest_streak.length,
        top_lang,
        persona
    );

    WrappedReport {
        id: uuid::Uuid::new_v4().to_string(),
        created_at: chrono::Utc::now().to_rfc3339(),
        year,
        timezone_label: timezone_label.to_string(),
        include_merges,
        repo_paths,
        repo_names,
        analytics,
        achievements,
        comparison,
        slides,
        developer_persona: persona,
        developer_persona_description: persona_desc,
        persona_reasons,
        narrative_headline,
        peak_month_narrative,
        share_summary,
    }
}

/// Convert a full report into a compact summary for history lists.
pub fn to_summary(report: &WrappedReport) -> ReportSummary {
    ReportSummary {
        id: report.id.clone(),
        created_at: report.created_at.clone(),
        year: report.year,
        total_commits: report.analytics.general.total_commits,
        total_repositories: report.analytics.general.total_repositories,
        active_days: report.analytics.general.active_days,
        longest_streak: report.analytics.activity.longest_streak.length,
        top_language: report
            .analytics
            .languages
            .first()
            .map(|l| l.language.clone()),
        unlocked_achievements: report.achievements.iter().filter(|a| a.unlocked).count(),
        developer_persona: report.developer_persona.clone(),
        repo_names: report.repo_names.clone(),
    }
}

fn build_comparison(cur: &AnalyticsResult, prev: &AnalyticsResult) -> YearComparison {
    let commits_delta_percent = if prev.general.total_commits > 0 {
        let delta = cur.general.total_commits as f64 - prev.general.total_commits as f64;
        Some(((delta / prev.general.total_commits as f64) * 1000.0).round() / 10.0)
    } else {
        None
    };

    let active_days_delta = cur.general.active_days as i64 - prev.general.active_days as i64;
    let summary = match commits_delta_percent {
        Some(p) if p > 5.0 => format!("Up {:.1}% in commits compared to {}.", p, prev.year),
        Some(p) if p < -5.0 => {
            format!("Down {:.1}% in commits compared to {}.", p.abs(), prev.year)
        }
        Some(_) => format!("Steady pace, closely matching {}.", prev.year),
        None => format!("First recorded commits compared to {}.", prev.year),
    };

    YearComparison {
        previous_year: prev.year,
        current_commits: cur.general.total_commits,
        previous_commits: prev.general.total_commits,
        commits_delta_percent,
        current_active_days: cur.general.active_days,
        previous_active_days: prev.general.active_days,
        active_days_delta,
        current_longest_streak: cur.activity.longest_streak.length,
        previous_longest_streak: prev.activity.longest_streak.length,
        current_additions: cur.general.total_additions,
        previous_additions: prev.general.total_additions,
        current_deletions: cur.general.total_deletions,
        previous_deletions: prev.general.total_deletions,
        current_repositories: cur.general.total_repositories,
        previous_repositories: prev.general.total_repositories,
        summary,
    }
}

fn build_narratives(analytics: &AnalyticsResult) -> (String, String) {
    let g = &analytics.general;
    let headline = if g.total_commits == 0 {
        format!("A quiet {} in the selected repositories.", analytics.year)
    } else if g.total_commits == 1 {
        "1 commit. Every great build starts somewhere.".to_string()
    } else {
        format!(
            "{} commits. Countless iterations. One year of building.",
            g.total_commits
        )
    };

    let peak_month = match &analytics.activity.most_active_month {
        Some(m) if m.commits > 0 => format!(
            "{} was your month. That's when your Git activity reached its peak with {} commits ({:.1}% of the year).",
            m.label, m.commits, m.percentage
        ),
        _ => "Not enough monthly data yet to identify a peak month.".to_string(),
    };

    (headline, peak_month)
}

fn derive_persona(analytics: &AnalyticsResult) -> (String, String, Vec<String>) {
    let g = &analytics.general;
    let a = &analytics.activity;

    if g.total_commits < 5 {
        return (
            "Quiet Horizon".to_string(),
            "Not enough commit history in this window to assign a strong developer personality."
                .to_string(),
            vec![format!(
                "Only {} commit(s) recorded in {} (5+ recommended for personality detection).",
                g.total_commits, analytics.year
            )],
        );
    }
    if a.longest_streak.length >= 21 {
        return (
            "The Streak Master".to_string(),
            "Your consistency stands out — you kept returning to code day after day.".to_string(),
            vec![
                format!(
                    "Longest consecutive active-day streak: {} days.",
                    a.longest_streak.length
                ),
                format!(
                    "{} total active days across {} months.",
                    g.active_days, g.active_months
                ),
            ],
        );
    }
    if a.late_night_percentage >= 25.0 {
        return (
            "The Night Owl".to_string(),
            "A notable share of your commits were authored between 22:00 and 04:59.".to_string(),
            vec![
                format!(
                    "{:.1}% of commits ({} total) landed between 22:00–04:59.",
                    a.late_night_percentage, a.night_commits
                ),
                "Measured strictly from commit author timestamps in your configured timezone."
                    .to_string(),
            ],
        );
    }
    if a.weekend_percentage >= 25.0 {
        return (
            "The Weekend Warrior".to_string(),
            "A large share of your Git activity happened on Saturdays and Sundays.".to_string(),
            vec![
                format!(
                    "{:.1}% of commits ({} total) occurred on weekends.",
                    a.weekend_percentage, a.weekend_commits
                ),
                format!(
                    "Most active weekday overall: {}.",
                    a.most_active_weekday
                        .as_ref()
                        .map(|w| w.label.as_str())
                        .unwrap_or("—")
                ),
            ],
        );
    }
    if analytics.languages.len() >= 6 {
        return (
            "The Polyglot".to_string(),
            "You moved comfortably across a broad mix of programming languages.".to_string(),
            vec![
                format!(
                    "{} distinct languages detected across modified files.",
                    analytics.languages.len()
                ),
                format!(
                    "Top languages: {}.",
                    analytics
                        .languages
                        .iter()
                        .take(3)
                        .map(|l| l.language.clone())
                        .collect::<Vec<_>>()
                        .join(", ")
                ),
            ],
        );
    }
    if g.total_deletions > g.total_additions && g.total_deletions >= 100 {
        return (
            "The Refactoring Enthusiast".to_string(),
            "You deleted more lines than you added, trimming and simplifying codebases."
                .to_string(),
            vec![
                format!(
                    "Deleted {} lines vs {} lines added.",
                    g.total_deletions, g.total_additions
                ),
                format!("Net line change: {} lines.", g.net_line_changes),
            ],
        );
    }
    if analytics
        .repositories
        .iter()
        .filter(|r| r.commits > 0)
        .count()
        >= 5
    {
        return (
            "The Project Explorer".to_string(),
            "You spread your energy across many repositories throughout the year.".to_string(),
            vec![format!(
                "Active in {} repositories during {}.",
                analytics
                    .repositories
                    .iter()
                    .filter(|r| r.commits > 0)
                    .count(),
                analytics.year
            )],
        );
    }
    (
        "The Consistent Builder".to_string(),
        "Measured commits, steady rhythm, and real progress across the year.".to_string(),
        vec![
            format!(
                "{} commits across {} active day(s).",
                g.total_commits, g.active_days
            ),
            format!(
                "Average cadence: {:.1} commits per active day.",
                g.average_commits_per_active_day
            ),
        ],
    )
}

/// Only include slides for which sufficient real data exists.
fn build_slides(
    analytics: &AnalyticsResult,
    comparison: Option<&YearComparison>,
    achievements: &[shared_models::Achievement],
) -> Vec<WrappedSlideDescriptor> {
    let mut slides = Vec::new();
    let mut add = |id: &str, title: &str, subtitle: &str, theme: &str| {
        let index = slides.len();
        slides.push(WrappedSlideDescriptor {
            id: id.to_string(),
            index,
            title: title.to_string(),
            subtitle: subtitle.to_string(),
            theme: theme.to_string(),
        });
    };

    add("intro", "Git Wrapped", "Your year in code", "aurora");
    add(
        "year-in-code",
        &format!("{} in Code", analytics.year),
        "Every commit tells a story",
        "ember",
    );

    if analytics.general.total_commits > 0 {
        add(
            "total-commits",
            "Total Commits",
            "Real work shipped locally",
            "violet",
        );
        add(
            "calendar",
            "Activity Calendar",
            "Your rhythm across the year",
            "ocean",
        );
    }
    if analytics.activity.most_active_month.is_some() {
        add(
            "most-active-month",
            "Peak Month",
            "When momentum peaked",
            "sunset",
        );
    }
    if analytics.activity.most_active_weekday.is_some() {
        add(
            "most-active-weekday",
            "Power Weekday",
            "Your sharpest day of the week",
            "mint",
        );
    }
    if analytics.activity.longest_streak.length > 0 {
        add(
            "streak",
            "Longest Streak",
            "Consecutive days of momentum",
            "gold",
        );
    }
    if analytics.activity.most_active_hour.is_some() {
        add(
            "hours",
            "Commit Hours",
            "Based on commit author timestamps only",
            "midnight",
        );
    }
    if !analytics.languages.is_empty() {
        add(
            "languages",
            "Languages",
            "The tools you reached for most",
            "prism",
        );
    }
    if !analytics.repositories.is_empty() {
        add(
            "repositories",
            "Top Repositories",
            "Where your focus lived",
            "cobalt",
        );
    }
    if !analytics.top_files.is_empty() {
        add(
            "files",
            "Most Modified Files",
            "The heart of your changes",
            "slate",
        );
    }
    if achievements.iter().any(|a| a.unlocked) {
        add(
            "achievements",
            "Achievements",
            "Milestones earned from your history",
            "royal",
        );
    }
    if comparison.is_some() {
        add(
            "comparison",
            "Year in Comparison",
            "How this year stacked up",
            "teal",
        );
    }
    add(
        "summary",
        "Your Summary Card",
        "Ready to share privately",
        "aurora",
    );

    slides
}
