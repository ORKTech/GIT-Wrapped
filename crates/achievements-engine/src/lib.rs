use chrono::NaiveDate;
use shared_models::{Achievement, AchievementRarity, AnalyticsResult};

/// Compute all reproducible developer achievements strictly from analytics data.
pub fn evaluate_achievements(analytics: &AnalyticsResult) -> Vec<Achievement> {
    let g = &analytics.general;
    let a = &analytics.activity;

    // Detect longest inactivity gap between active days (for Comeback Developer)
    let max_gap_days = compute_max_gap_days(analytics);
    let max_month_commits = a.most_active_month.as_ref().map(|m| m.commits).unwrap_or(0);
    let net_deletions = g.total_deletions > g.total_additions && g.total_deletions >= 100;
    let deletion_ratio = if g.total_additions > 0 {
        g.total_deletions as f64 / g.total_additions as f64
    } else {
        0.0
    };

    vec![
        // 1. Night Owl
        build(
            "night-owl",
            "Night Owl",
            "Shipped commits after dark between 22:00 and 04:59.",
            "moon",
            AchievementRarity::Uncommon,
            a.night_commits >= 10 || a.late_night_percentage >= 15.0,
            "At least 10 commits or 15% of commits between 22:00 and 04:59.",
            a.night_commits as f64,
            10.0,
            vec![
                format!("{} late-night commit(s)", a.night_commits),
                format!("{:.1}% of total activity", a.late_night_percentage),
            ],
        ),
        // 2. Early Bird
        build(
            "early-bird",
            "Early Bird",
            "Started coding early with commits between 05:00 and 08:59.",
            "sunrise",
            AchievementRarity::Uncommon,
            a.early_morning_commits >= 10,
            "At least 10 commits between 05:00 and 08:59.",
            a.early_morning_commits as f64,
            10.0,
            vec![format!("{} early-morning commit(s)", a.early_morning_commits)],
        ),
        // 3. Weekend Warrior
        build(
            "weekend-warrior",
            "Weekend Warrior",
            "Kept building through Saturdays and Sundays.",
            "calendar",
            AchievementRarity::Uncommon,
            a.weekend_commits >= 15 || a.weekend_percentage >= 20.0,
            "At least 15 commits or 20% of commits on weekends.",
            a.weekend_commits as f64,
            15.0,
            vec![
                format!("{} weekend commit(s)", a.weekend_commits),
                format!("{:.1}% of total commits", a.weekend_percentage),
            ],
        ),
        // 4. Consistency King
        build(
            "consistency-king",
            "Consistency King",
            "Showed up steadily throughout the year.",
            "crown",
            AchievementRarity::Rare,
            g.active_days >= 100 && g.active_months >= 9,
            "At least 100 active days across 9 or more active months.",
            g.active_days as f64,
            100.0,
            vec![
                format!("{} active day(s)", g.active_days),
                format!("{} active month(s)", g.active_months),
            ],
        ),
        // 5. Comeback Developer
        build(
            "comeback-developer",
            "Comeback Developer",
            "Returned stronger after a long break between commits.",
            "refresh-cw",
            AchievementRarity::Uncommon,
            max_gap_days >= 30 && g.active_days >= 5,
            "At least a 30-day gap between two active days with 5+ total active days.",
            max_gap_days as f64,
            30.0,
            vec![format!("Longest break before returning: {} days", max_gap_days)],
        ),
        // 6. Polyglot
        build(
            "polyglot",
            "Polyglot",
            "Moved fluidly across multiple programming languages.",
            "languages",
            AchievementRarity::Rare,
            analytics.languages.len() >= 5,
            "Touched files across 5 or more detected languages.",
            analytics.languages.len() as f64,
            5.0,
            vec![
                format!("{} language(s) detected", analytics.languages.len()),
                analytics
                    .languages
                    .iter()
                    .take(4)
                    .map(|l| l.language.clone())
                    .collect::<Vec<_>>()
                    .join(", "),
            ],
        ),
        // 7. Refactoring Enthusiast
        build(
            "refactoring-enthusiast",
            "Refactoring Enthusiast",
            "Deleted code generously to keep projects lean and maintainable.",
            "scissors",
            AchievementRarity::Rare,
            net_deletions || (g.total_deletions >= 500 && deletion_ratio >= 0.45),
            "More deletions than additions (min 100 lines), or 500+ deletions at >=45% of additions.",
            g.total_deletions as f64,
            500.0,
            vec![
                format!("{} lines deleted", g.total_deletions),
                format!("{} lines added", g.total_additions),
            ],
        ),
        // 8. Marathon Month
        build(
            "marathon-month",
            "Marathon Month",
            "Delivered a massive wave of commits in a single month.",
            "flame",
            AchievementRarity::Epic,
            max_month_commits >= 100,
            "At least 100 commits in a single calendar month.",
            max_month_commits as f64,
            100.0,
            vec![match &a.most_active_month {
                Some(m) => format!("{}: {} commits", m.label, m.commits),
                None => "No monthly peak yet".to_string(),
            }],
        ),
        // 9. First Commit
        build(
            "first-commit",
            "First Commit",
            "Captured your first commit of the reporting year.",
            "flag",
            AchievementRarity::Common,
            g.total_commits >= 1,
            "At least 1 commit in the reporting year.",
            g.total_commits.min(1) as f64,
            1.0,
            vec![match &analytics.first_commit {
                Some(c) => format!("{} ({})", c.short_hash, c.date),
                None => "No commits found".to_string(),
            }],
        ),
        // 10. Repository Explorer
        build(
            "repository-explorer",
            "Repository Explorer",
            "Contributed across multiple repositories this year.",
            "folder-git-2",
            AchievementRarity::Uncommon,
            analytics.repositories.iter().filter(|r| r.commits > 0).count() >= 3,
            "At least 3 active repositories with commits in the reporting year.",
            analytics.repositories.iter().filter(|r| r.commits > 0).count() as f64,
            3.0,
            vec![format!(
                "{} active repo(s) out of {}",
                analytics.repositories.iter().filter(|r| r.commits > 0).count(),
                g.total_repositories
            )],
        ),
        // 11. Streak Master
        build(
            "streak-master",
            "Streak Master",
            "Maintained an impressive consecutive-day commit streak.",
            "zap",
            AchievementRarity::Legendary,
            a.longest_streak.length >= 14,
            "Longest consecutive commit streak of 14 or more days.",
            a.longest_streak.length as f64,
            14.0,
            vec![format!("Longest streak: {} day(s)", a.longest_streak.length)],
        ),
        // 12. Busy Bee
        build(
            "busy-bee",
            "Busy Bee",
            "Kept a high commit cadence across the year.",
            "sparkles",
            AchievementRarity::Epic,
            g.total_commits >= 250,
            "At least 250 commits in the reporting year.",
            g.total_commits as f64,
            250.0,
            vec![
                format!("{} total commits", g.total_commits),
                format!("{:.1} avg commits/active day", g.average_commits_per_active_day),
            ],
        ),
    ]
}

fn compute_max_gap_days(analytics: &AnalyticsResult) -> i64 {
    let active_dates: Vec<NaiveDate> = analytics
        .activity
        .daily
        .iter()
        .filter(|d| d.commits > 0)
        .filter_map(|d| NaiveDate::parse_from_str(&d.date, "%Y-%m-%d").ok())
        .collect();

    if active_dates.len() < 2 {
        return 0;
    }

    active_dates
        .windows(2)
        .map(|w| w[1].signed_duration_since(w[0]).num_days())
        .max()
        .unwrap_or(0)
}

#[allow(clippy::too_many_arguments)]
fn build(
    id: &str,
    name: &str,
    description: &str,
    icon: &str,
    rarity: AchievementRarity,
    unlocked: bool,
    unlock_condition: &str,
    current: f64,
    target: f64,
    supporting_stats: Vec<String>,
) -> Achievement {
    let percent = if target <= 0.0 {
        if unlocked {
            100.0
        } else {
            0.0
        }
    } else {
        ((current / target) * 100.0).clamp(0.0, 100.0)
    };
    Achievement {
        id: id.to_string(),
        name: name.to_string(),
        description: description.to_string(),
        icon: icon.to_string(),
        rarity,
        unlocked,
        unlock_condition: unlock_condition.to_string(),
        progress_current: current,
        progress_target: target,
        progress_percent: (percent * 10.0).round() / 10.0,
        supporting_stats: supporting_stats
            .into_iter()
            .filter(|s| !s.is_empty())
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use shared_models::NamedCount;

    #[test]
    fn unlocks_first_commit_and_polyglot() {
        let mut analytics = AnalyticsResult::default();
        analytics.general.total_commits = 5;
        analytics.general.active_days = 2;
        analytics.activity.most_active_month = Some(NamedCount {
            label: "January".into(),
            commits: 5,
            additions: 10,
            deletions: 2,
            percentage: 100.0,
        });
        for lang in ["Rust", "TypeScript", "Python", "Go", "Shell"] {
            analytics.languages.push(shared_models::LanguageStat {
                language: lang.into(),
                color: "#fff".into(),
                files_touched: 1,
                commits: 1,
                additions: 10,
                deletions: 0,
                percentage: 20.0,
                is_estimate: false,
                monthly: vec![0; 12],
            });
        }

        let ach = evaluate_achievements(&analytics);
        assert_eq!(ach.len(), 12);
        assert!(
            ach.iter()
                .find(|a| a.id == "first-commit")
                .unwrap()
                .unlocked
        );
        assert!(ach.iter().find(|a| a.id == "polyglot").unwrap().unlocked);
        assert!(!ach.iter().find(|a| a.id == "busy-bee").unwrap().unlocked);
    }
}
