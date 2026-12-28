use base64::Engine;
use shared_models::{
    BatchExportRequest, ExportAspectRatio, ExportFormat, ExportPrivacyOptions, ExportRequest,
    ExportResult, WrappedReport,
};
use std::fs;
use std::path::Path;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ExportError {
    #[error("Failed to create output directory: {0}")]
    Io(#[from] std::io::Error),
    #[error("Serialization error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Invalid image payload: {0}")]
    InvalidPng(String),
    #[error("Invalid archive request: {0}")]
    InvalidZip(String),
}

/// Apply privacy redactions to a cloned report before exporting.
pub fn redact_report(report: &WrappedReport, privacy: &ExportPrivacyOptions) -> WrappedReport {
    let mut r = report.clone();

    if privacy.hide_repo_names {
        let mut map = std::collections::HashMap::new();
        for (i, name) in r.repo_names.iter_mut().enumerate() {
            let alias = format!("Repository {}", i + 1);
            map.insert(name.clone(), alias.clone());
            *name = alias;
        }
        r.repo_paths = r
            .repo_paths
            .iter()
            .enumerate()
            .map(|(i, _)| format!("<hidden-repo-{}>", i + 1))
            .collect();
        for repo in &mut r.analytics.repositories {
            if let Some(alias) = map.get(&repo.name) {
                repo.name = alias.clone();
            } else {
                repo.name = "Hidden Repository".to_string();
            }
            repo.path = "<hidden>".to_string();
        }
        if let Some(ref mut top) = r.analytics.most_active_repository {
            top.name = map
                .get(&top.name)
                .cloned()
                .unwrap_or_else(|| "Hidden Repository".to_string());
            top.path = "<hidden>".to_string();
        }
        for f in &mut r.analytics.top_files {
            f.repo_name = map
                .get(&f.repo_name)
                .cloned()
                .unwrap_or_else(|| "Hidden Repository".to_string());
        }
        for c in [
            &mut r.analytics.first_commit,
            &mut r.analytics.last_commit,
            &mut r.analytics.largest_commit,
        ]
        .into_iter()
        .flatten()
        {
            c.repo_name = map
                .get(&c.repo_name)
                .cloned()
                .unwrap_or_else(|| "Hidden Repository".to_string());
        }
    }

    if privacy.hide_emails {
        for c in &mut r.analytics.contributors {
            c.email = String::new();
        }
    }

    if privacy.hide_authors {
        for (i, c) in r.analytics.contributors.iter_mut().enumerate() {
            c.name = format!("Contributor {}", i + 1);
            c.email = String::new();
        }
        for c in [
            &mut r.analytics.first_commit,
            &mut r.analytics.last_commit,
            &mut r.analytics.largest_commit,
        ]
        .into_iter()
        .flatten()
        {
            c.author_name = "Anonymous".to_string();
        }
    }

    if privacy.hide_file_paths {
        for (i, f) in r.analytics.top_files.iter_mut().enumerate() {
            f.path = format!("<file-{}>", i + 1);
        }
        for (i, d) in r.analytics.top_directories.iter_mut().enumerate() {
            d.directory = format!("<dir-{}>", i + 1);
        }
    }

    r
}

/// Export a report to JSON, SVG, PNG, or PDF and verify the written file exists and is non-empty.
pub fn export_report(
    report: &WrappedReport,
    request: &ExportRequest,
) -> Result<ExportResult, ExportError> {
    let redacted = redact_report(report, &request.privacy);
    let out_path = Path::new(&request.output_path);
    if let Some(parent) = out_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)?;
        }
    }

    let (bytes, format_name) = match request.format {
        ExportFormat::Json => {
            let json = serde_json::to_vec_pretty(&redacted)?;
            (json, "json")
        }
        ExportFormat::Svg => {
            let svg = render_summary_svg(
                &redacted,
                &request.aspect_ratio,
                &request.theme,
                request.privacy.show_branding,
            );
            (svg.into_bytes(), "svg")
        }
        ExportFormat::Png => {
            if let Some(data_url) = &request.card_data_url {
                let raw = decode_data_url_png(data_url)?;
                (raw, "png")
            } else {
                return Err(ExportError::InvalidPng(
                    "PNG export requires a rendered canvas payload from the desktop app. Use SVG, PDF, or JSON from the CLI.".to_string(),
                ));
            }
        }
        ExportFormat::Jpeg => {
            if let Some(data_url) = &request.card_data_url {
                let raw = decode_data_url_jpeg(data_url)?;
                (raw, "jpeg")
            } else {
                return Err(ExportError::InvalidPng(
                    "JPEG export requires a rendered canvas payload from the desktop app."
                        .to_string(),
                ));
            }
        }
        ExportFormat::Pdf => {
            let pdf = render_report_pdf(&redacted, request.privacy.show_branding);
            (pdf, "pdf")
        }
        ExportFormat::Zip => {
            return Err(ExportError::InvalidZip(
                "Use export_batch_zip for multi-asset ZIP archives.".to_string(),
            ));
        }
    };

    fs::write(out_path, &bytes)?;
    let meta = fs::metadata(out_path)?;
    let verified = meta.is_file() && meta.len() > 0;

    Ok(ExportResult {
        output_path: request.output_path.clone(),
        format: format_name.to_string(),
        bytes_written: meta.len(),
        verified,
    })
}

fn decode_data_url_png(data_url: &str) -> Result<Vec<u8>, ExportError> {
    let b64 = data_url
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(data_url);
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64.trim())
        .map_err(|e| ExportError::InvalidPng(e.to_string()))?;
    // Verify PNG magic signature
    if bytes.len() < 8 || &bytes[0..8] != b"\x89PNG\r\n\x1a\n" {
        return Err(ExportError::InvalidPng(
            "Payload is not a valid PNG image".to_string(),
        ));
    }
    Ok(bytes)
}

fn decode_data_url_jpeg(data_url: &str) -> Result<Vec<u8>, ExportError> {
    let b64 = data_url
        .strip_prefix("data:image/jpeg;base64,")
        .or_else(|| data_url.strip_prefix("data:image/jpg;base64,"))
        .unwrap_or(data_url);
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64.trim())
        .map_err(|e| ExportError::InvalidPng(e.to_string()))?;
    // Verify JPEG SOI magic bytes (FF D8)
    if bytes.len() < 4 || bytes[0] != 0xFF || bytes[1] != 0xD8 {
        return Err(ExportError::InvalidPng(
            "Payload is not a valid JPEG image".to_string(),
        ));
    }
    Ok(bytes)
}

/// Export multiple rendered assets (PNG/JPEG/SVG/JSON/PDF) into a single valid ZIP archive.
pub fn export_batch_zip(request: &BatchExportRequest) -> Result<ExportResult, ExportError> {
    if request.files.is_empty() {
        return Err(ExportError::InvalidZip(
            "No files selected for ZIP export.".to_string(),
        ));
    }

    let out_path = Path::new(&request.output_path);
    if let Some(parent) = out_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)?;
        }
    }

    let mut entries: Vec<(String, Vec<u8>)> = Vec::with_capacity(request.files.len());
    for file in &request.files {
        let safe_name = sanitize_zip_filename(&file.filename);
        let raw_b64 = file
            .data_base64
            .split_once(";base64,")
            .map(|(_, rest)| rest)
            .unwrap_or(&file.data_base64);
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(raw_b64.trim())
            .map_err(|e| {
                ExportError::InvalidZip(format!("Invalid base64 for '{}': {}", safe_name, e))
            })?;
        entries.push((safe_name, bytes));
    }

    let zip_bytes = build_stored_zip(&entries);
    fs::write(out_path, &zip_bytes)?;
    let meta = fs::metadata(out_path)?;

    Ok(ExportResult {
        output_path: request.output_path.clone(),
        format: "zip".to_string(),
        bytes_written: meta.len(),
        verified: meta.is_file() && meta.len() > 0 && zip_bytes.starts_with(b"PK\x03\x04"),
    })
}

fn sanitize_zip_filename(name: &str) -> String {
    let base = name.replace('\\', "/");
    let leaf = base.rsplit('/').next().unwrap_or("asset");
    let safe: String = leaf
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.' | ' ') {
                c
            } else {
                '_'
            }
        })
        .collect();
    if safe.is_empty() {
        "asset.bin".to_string()
    } else {
        safe
    }
}

fn crc32(data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            if crc & 1 != 0 {
                crc = (crc >> 1) ^ 0xEDB8_8320;
            } else {
                crc >>= 1;
            }
        }
    }
    !crc
}

/// Pure-Rust standards-compliant ZIP archive builder (STORE method, zero extra deps).
fn build_stored_zip(entries: &[(String, Vec<u8>)]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut central = Vec::new();

    for (name, data) in entries {
        let name_bytes = name.as_bytes();
        let offset = out.len() as u32;
        let crc = crc32(data);
        let size = data.len() as u32;

        // Local file header
        out.extend_from_slice(&0x0403_4B50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes()); // version needed
        out.extend_from_slice(&0u16.to_le_bytes()); // flags
        out.extend_from_slice(&0u16.to_le_bytes()); // STORE method
        out.extend_from_slice(&0u16.to_le_bytes()); // mod time
        out.extend_from_slice(&0u16.to_le_bytes()); // mod date
        out.extend_from_slice(&crc.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes());
        out.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // extra length
        out.extend_from_slice(name_bytes);
        out.extend_from_slice(data);

        // Central directory header
        central.extend_from_slice(&0x0201_4B50u32.to_le_bytes());
        central.extend_from_slice(&20u16.to_le_bytes()); // version made by
        central.extend_from_slice(&20u16.to_le_bytes()); // version needed
        central.extend_from_slice(&0u16.to_le_bytes()); // flags
        central.extend_from_slice(&0u16.to_le_bytes()); // method
        central.extend_from_slice(&0u16.to_le_bytes()); // mod time
        central.extend_from_slice(&0u16.to_le_bytes()); // mod date
        central.extend_from_slice(&crc.to_le_bytes());
        central.extend_from_slice(&size.to_le_bytes());
        central.extend_from_slice(&size.to_le_bytes());
        central.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes()); // extra len
        central.extend_from_slice(&0u16.to_le_bytes()); // comment len
        central.extend_from_slice(&0u16.to_le_bytes()); // disk start
        central.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
        central.extend_from_slice(&0u32.to_le_bytes()); // external attrs
        central.extend_from_slice(&offset.to_le_bytes());
        central.extend_from_slice(name_bytes);
    }

    let cd_offset = out.len() as u32;
    let cd_size = central.len() as u32;
    out.extend_from_slice(&central);

    // End of central directory record
    out.extend_from_slice(&0x0605_4B50u32.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&(entries.len() as u16).to_le_bytes());
    out.extend_from_slice(&(entries.len() as u16).to_le_bytes());
    out.extend_from_slice(&cd_size.to_le_bytes());
    out.extend_from_slice(&cd_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());

    out
}

fn dimensions(ratio: &ExportAspectRatio) -> (u32, u32) {
    match ratio {
        ExportAspectRatio::Landscape16x9 => (1200, 675),
        ExportAspectRatio::Square1x1 => (1080, 1080),
        ExportAspectRatio::Portrait9x16 => (1080, 1920),
        ExportAspectRatio::DocumentA4 => (1240, 1754),
    }
}

fn xml_escape(input: &str) -> String {
    input
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

/// Generate a crisp, high-resolution, shareable SVG summary card.
pub fn render_summary_svg(
    report: &WrappedReport,
    ratio: &ExportAspectRatio,
    theme: &str,
    show_branding: bool,
) -> String {
    let (w, h) = dimensions(ratio);
    let is_light = theme.eq_ignore_ascii_case("light");
    let bg1 = if is_light { "#f8fafc" } else { "#09090f" };
    let bg2 = if is_light { "#e0e7ff" } else { "#1a1033" };
    let text_primary = if is_light { "#0f172a" } else { "#f8fafc" };
    let text_muted = if is_light { "#475569" } else { "#94a3b8" };
    let card_bg = if is_light {
        "rgba(255,255,255,0.82)"
    } else {
        "rgba(255,255,255,0.06)"
    };
    let card_stroke = if is_light {
        "rgba(15,23,42,0.08)"
    } else {
        "rgba(255,255,255,0.12)"
    };

    let g = &report.analytics.general;
    let a = &report.analytics.activity;
    let top_lang = report
        .analytics
        .languages
        .first()
        .map(|l| format!("{} ({:.0}%)", l.language, l.percentage))
        .unwrap_or_else(|| "—".to_string());
    let top_repo = report
        .analytics
        .most_active_repository
        .as_ref()
        .map(|r| r.name.clone())
        .unwrap_or_else(|| "—".to_string());
    let unlocked = report.achievements.iter().filter(|x| x.unlocked).count();
    let pad = (w as f64 * 0.06) as u32;
    let card_w = (w - pad * 2 - 24) / 2;
    let title_y = if h > w { 170 } else { 130 };
    let grid_y = title_y + 110;

    let mut lang_bars = String::new();
    let bar_y_start = grid_y + 270;
    let bar_total_w = w - pad * 2;
    for (i, lang) in report.analytics.languages.iter().take(4).enumerate() {
        let y = bar_y_start + (i as u32 * 44);
        let fill_w =
            ((lang.percentage / 100.0) * (bar_total_w.saturating_sub(220) as f64)).max(12.0) as u32;
        lang_bars.push_str(&format!(
            r#"<text x="{x}" y="{ty}" fill="{tp}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="20" font-weight="600">{name}</text>
<rect x="{bx}" y="{by}" width="{bw}" height="16" rx="8" fill="{bg}"/>
<rect x="{bx}" y="{by}" width="{fw}" height="16" rx="8" fill="{color}"/>
<text x="{px}" y="{ty}" text-anchor="end" fill="{tm}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="18">{pct:.1}%</text>"#,
            x = pad,
            ty = y + 14,
            tp = text_primary,
            name = xml_escape(&lang.language),
            bx = pad + 160,
            by = y,
            bw = bar_total_w.saturating_sub(230),
            bg = if is_light { "rgba(15,23,42,0.08)" } else { "rgba(255,255,255,0.1)" },
            fw = fill_w,
            color = xml_escape(&lang.color),
            px = w - pad,
            tm = text_muted,
            pct = lang.percentage,
        ));
    }

    let branding = if show_branding {
        format!(
            r#"<text x="{x}" y="{y}" fill="{tm}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="18" font-weight="600">Git Wrapped • Your year in code</text>"#,
            x = pad,
            y = h - 40,
            tm = text_muted,
        )
    } else {
        String::new()
    };

    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{bg1}"/>
      <stop offset="100%" stop-color="{bg2}"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#8b5cf6"/>
      <stop offset="50%" stop-color="#ec4899"/>
      <stop offset="100%" stop-color="#f97316"/>
    </linearGradient>
    <radialGradient id="glow1" cx="85%" cy="15%" r="50%">
      <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="15%" cy="85%" r="45%">
      <stop offset="0%" stop-color="#ec4899" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="{w}" height="{h}" fill="url(#bg)"/>
  <rect width="{w}" height="{h}" fill="url(#glow1)"/>
  <rect width="{w}" height="{h}" fill="url(#glow2)"/>
  <text x="{pad}" y="{eyebrow_y}" fill="url(#accent)" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="22" font-weight="800" letter-spacing="3">{year} YEAR IN CODE</text>
  <text x="{pad}" y="{title_y}" fill="{text_primary}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="60" font-weight="800">{persona}</text>
  <text x="{pad}" y="{sub_y}" fill="{text_muted}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="22">{persona_desc}</text>

  <rect x="{pad}" y="{grid_y}" width="{card_w}" height="106" rx="20" fill="{card_bg}" stroke="{card_stroke}"/>
  <text x="{c1x}" y="{c1l}" fill="{text_muted}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="16" font-weight="600">TOTAL COMMITS</text>
  <text x="{c1x}" y="{c1v}" fill="{text_primary}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="40" font-weight="800">{commits}</text>

  <rect x="{c2rx}" y="{grid_y}" width="{card_w}" height="106" rx="20" fill="{card_bg}" stroke="{card_stroke}"/>
  <text x="{c2x}" y="{c1l}" fill="{text_muted}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="16" font-weight="600">ACTIVE DAYS</text>
  <text x="{c2x}" y="{c1v}" fill="{text_primary}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="40" font-weight="800">{active_days}</text>

  <rect x="{pad}" y="{row2_y}" width="{card_w}" height="106" rx="20" fill="{card_bg}" stroke="{card_stroke}"/>
  <text x="{c1x}" y="{c2l}" fill="{text_muted}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="16" font-weight="600">LONGEST STREAK</text>
  <text x="{c1x}" y="{c2v}" fill="{text_primary}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="36" font-weight="800">{streak} days</text>

  <rect x="{c2rx}" y="{row2_y}" width="{card_w}" height="106" rx="20" fill="{card_bg}" stroke="{card_stroke}"/>
  <text x="{c2x}" y="{c2l}" fill="{text_muted}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="16" font-weight="600">TOP REPOSITORY</text>
  <text x="{c2x}" y="{c2v}" fill="{text_primary}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="30" font-weight="800">{top_repo}</text>

  {lang_bars}
  <text x="{right_x}" y="{foot_y}" text-anchor="end" fill="{text_muted}" font-family="Segoe UI, Inter, system-ui, sans-serif" font-size="18">{unlocked} achievements • {top_lang}</text>
  {branding}
</svg>"##,
        w = w,
        h = h,
        bg1 = bg1,
        bg2 = bg2,
        pad = pad,
        eyebrow_y = title_y - 62,
        year = report.year,
        title_y = title_y,
        text_primary = text_primary,
        persona = xml_escape(&report.developer_persona),
        sub_y = title_y + 42,
        text_muted = text_muted,
        persona_desc = xml_escape(&report.developer_persona_description),
        grid_y = grid_y,
        card_w = card_w,
        card_bg = card_bg,
        card_stroke = card_stroke,
        c1x = pad + 26,
        c1l = grid_y + 34,
        c1v = grid_y + 82,
        commits = g.total_commits,
        c2rx = pad + card_w + 24,
        c2x = pad + card_w + 50,
        active_days = g.active_days,
        row2_y = grid_y + 128,
        c2l = grid_y + 162,
        c2v = grid_y + 208,
        streak = a.longest_streak.length,
        top_repo = xml_escape(&top_repo),
        lang_bars = lang_bars,
        right_x = w - pad,
        foot_y = h - 40,
        unlocked = unlocked,
        top_lang = xml_escape(&top_lang),
        branding = branding,
    )
}

/// Generate a valid, standards-compliant multi-section PDF document using pure Rust (zero external binaries).
pub fn render_report_pdf(report: &WrappedReport, show_branding: bool) -> Vec<u8> {
    let g = &report.analytics.general;
    let a = &report.analytics.activity;

    let mut lines: Vec<(f32, bool, String)> = Vec::new();
    lines.push((
        22.0,
        true,
        format!("Git Wrapped {} - Annual Report", report.year),
    ));
    lines.push((
        12.0,
        false,
        format!("Persona: {}", report.developer_persona),
    ));
    lines.push((10.0, false, report.developer_persona_description.clone()));
    lines.push((
        10.0,
        false,
        format!(
            "Timezone: {} | Merges included: {}",
            report.timezone_label, report.include_merges
        ),
    ));
    lines.push((10.0, false, String::new()));

    lines.push((14.0, true, "Overview".to_string()));
    lines.push((10.5, false, format!("Total Commits: {}", g.total_commits)));
    lines.push((
        10.5,
        false,
        format!(
            "Active Days: {} | Active Weeks: {} | Active Months: {}",
            g.active_days, g.active_weeks, g.active_months
        ),
    ));
    lines.push((
        10.5,
        false,
        format!(
            "Repositories: {} | Contributors: {}",
            g.total_repositories, g.total_contributors
        ),
    ));
    lines.push((
        10.5,
        false,
        format!(
            "Lines Added: +{} | Lines Deleted: -{} | Net: {}",
            g.total_additions, g.total_deletions, g.net_line_changes
        ),
    ));
    lines.push((
        10.5,
        false,
        format!(
            "Average Commits / Active Day: {:.1}",
            g.average_commits_per_active_day
        ),
    ));
    lines.push((
        10.5,
        false,
        format!("Longest Streak: {} day(s)", a.longest_streak.length),
    ));
    if let Some(m) = &a.most_active_month {
        lines.push((
            10.5,
            false,
            format!("Most Active Month: {} ({} commits)", m.label, m.commits),
        ));
    }
    if let Some(d) = &a.most_active_weekday {
        lines.push((
            10.5,
            false,
            format!("Most Active Weekday: {} ({} commits)", d.label, d.commits),
        ));
    }
    lines.push((10.0, false, String::new()));

    lines.push((14.0, true, "Top Languages (Estimated)".to_string()));
    for lang in report.analytics.languages.iter().take(6) {
        lines.push((
            10.5,
            false,
            format!(
                "- {}: {:.1}% ({} commits, +{} / -{})",
                lang.language, lang.percentage, lang.commits, lang.additions, lang.deletions
            ),
        ));
    }
    lines.push((10.0, false, String::new()));

    lines.push((14.0, true, "Top Repositories".to_string()));
    for repo in report.analytics.repositories.iter().take(6) {
        lines.push((
            10.5,
            false,
            format!(
                "- {}: {} commits ({:.1}%), {} active days",
                repo.name, repo.commits, repo.percentage, repo.active_days
            ),
        ));
    }
    lines.push((10.0, false, String::new()));

    let unlocked: Vec<_> = report.achievements.iter().filter(|x| x.unlocked).collect();
    lines.push((
        14.0,
        true,
        format!("Unlocked Achievements ({})", unlocked.len()),
    ));
    for ach in unlocked.iter().take(12) {
        lines.push((
            10.5,
            false,
            format!("- {} [{:?}]: {}", ach.name, ach.rarity, ach.description),
        ));
    }

    if let Some(cmp) = &report.comparison {
        lines.push((10.0, false, String::new()));
        lines.push((14.0, true, format!("Comparison vs {}", cmp.previous_year)));
        lines.push((10.5, false, cmp.summary.clone()));
    }

    if show_branding {
        lines.push((10.0, false, String::new()));
        lines.push((
            9.0,
            false,
            "Generated locally by Git Wrapped - Your year in code.".to_string(),
        ));
    }

    // Build multi-page PDF streams so long reports never clip off a single page
    let mut pages_streams: Vec<Vec<u8>> = Vec::new();
    let mut content = String::from("BT\n");
    let mut y: f32 = 790.0;
    for (size, bold, text) in lines {
        if y < 60.0 {
            content.push_str("ET\n");
            pages_streams.push(content.into_bytes());
            content = String::from("BT\n");
            y = 790.0;
        }
        let font = if bold { "/F2" } else { "/F1" };
        let safe = pdf_escape(&text);
        content.push_str(&format!(
            "{font} {size:.1} Tf\n1 0 0 1 54 {y:.1} Tm\n({safe}) Tj\n"
        ));
        y -= size * 1.45;
    }
    content.push_str("ET\n");
    pages_streams.push(content.into_bytes());

    let title = format!("Git Wrapped {} - Annual Report", report.year);
    let creator = "Git Wrapped";
    build_multi_page_pdf(&pages_streams, &title, creator)
}

fn pdf_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '(' => out.push_str(r"\("),
            ')' => out.push_str(r"\)"),
            '\\' => out.push_str(r"\\"),
            c if c.is_ascii() && !c.is_ascii_control() => out.push(c),
            _ => out.push(' '),
        }
    }
    out
}

fn build_multi_page_pdf(streams: &[Vec<u8>], title: &str, creator: &str) -> Vec<u8> {
    let mut pdf = Vec::new();
    pdf.extend_from_slice(b"%PDF-1.4\n");

    let mut offsets = vec![0usize];
    let push_obj = |buf: &mut Vec<u8>, offs: &mut Vec<usize>, body: &[u8]| -> usize {
        offs.push(buf.len());
        let id = offs.len() - 1;
        buf.extend_from_slice(format!("{id} 0 obj\n").as_bytes());
        buf.extend_from_slice(body);
        buf.extend_from_slice(b"\nendobj\n");
        id
    };

    // Object IDs: 1=Catalog, 2=Pages, 3=Info, 4=F1, 5=F2, then pairs of (Page, Content)
    let page_count = streams.len();
    let kids: Vec<String> = (0..page_count)
        .map(|i| format!("{} 0 R", 6 + i * 2))
        .collect();

    push_obj(&mut pdf, &mut offsets, b"<< /Type /Catalog /Pages 2 0 R >>");
    push_obj(
        &mut pdf,
        &mut offsets,
        format!(
            "<< /Type /Pages /Kids [{}] /Count {} >>",
            kids.join(" "),
            page_count
        )
        .as_bytes(),
    );
    push_obj(
        &mut pdf,
        &mut offsets,
        format!(
            "<< /Title ({}) /Creator ({}) /Producer (Git Wrapped Export Engine) >>",
            pdf_escape(title),
            pdf_escape(creator)
        )
        .as_bytes(),
    );
    push_obj(
        &mut pdf,
        &mut offsets,
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    );
    push_obj(
        &mut pdf,
        &mut offsets,
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    );

    for (i, stream) in streams.iter().enumerate() {
        let content_id = 7 + i * 2;
        push_obj(
            &mut pdf,
            &mut offsets,
            format!(
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents {} 0 R >>",
                content_id
            )
            .as_bytes(),
        );
        let mut stream_obj = format!("<< /Length {} >>\nstream\n", stream.len()).into_bytes();
        stream_obj.extend_from_slice(stream);
        stream_obj.extend_from_slice(b"\nendstream");
        push_obj(&mut pdf, &mut offsets, &stream_obj);
    }

    let xref_start = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n", offsets.len()).as_bytes());
    pdf.extend_from_slice(b"0000000000 65535 f \n");
    for off in &offsets[1..] {
        pdf.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R /Info 3 0 R >>\nstartxref\n{}\n%%EOF\n",
            offsets.len(),
            xref_start
        )
        .as_bytes(),
    );
    pdf
}

#[cfg(test)]
mod tests {
    use super::*;
    use shared_models::ExportScope;
    use tempfile::TempDir;

    fn sample_report() -> WrappedReport {
        WrappedReport {
            id: "rep-1".into(),
            created_at: "2026-12-28T00:00:00Z".into(),
            year: 2026,
            timezone_label: "UTC".into(),
            include_merges: false,
            repo_paths: vec!["/secret/path/my-app".into()],
            repo_names: vec!["my-secret-app".into()],
            analytics: shared_models::AnalyticsResult {
                contributors: vec![shared_models::ContributorStat {
                    name: "Alice".into(),
                    email: "alice@secret.com".into(),
                    commits: 10,
                    additions: 100,
                    deletions: 20,
                    active_days: 5,
                    percentage: 100.0,
                }],
                ..Default::default()
            },
            achievements: vec![],
            comparison: None,
            slides: vec![],
            developer_persona: "The Builder".into(),
            developer_persona_description: "Ships steadily.".into(),
            persona_reasons: vec!["Consistent commits.".into()],
            narrative_headline: "10 commits. One year of building.".into(),
            peak_month_narrative: "June was your peak month.".into(),
            share_summary: "summary".into(),
        }
    }

    #[test]
    fn redacts_private_fields() {
        let report = sample_report();
        let redacted = redact_report(
            &report,
            &ExportPrivacyOptions {
                hide_repo_names: true,
                hide_emails: true,
                hide_authors: true,
                hide_file_paths: true,
                show_branding: false,
            },
        );
        assert_eq!(redacted.repo_names[0], "Repository 1");
        assert_eq!(redacted.analytics.contributors[0].email, "");
        assert_eq!(redacted.analytics.contributors[0].name, "Contributor 1");
    }

    #[test]
    fn writes_and_verifies_svg_pdf_json() {
        let tmp = TempDir::new().unwrap();
        let report = sample_report();

        for (fmt, name) in [
            (ExportFormat::Json, "out.json"),
            (ExportFormat::Svg, "out.svg"),
            (ExportFormat::Pdf, "out.pdf"),
        ] {
            let path = tmp.path().join(name);
            let res = export_report(
                &report,
                &ExportRequest {
                    report_id: None,
                    output_path: path.to_string_lossy().to_string(),
                    format: fmt,
                    scope: ExportScope::SummaryCard,
                    aspect_ratio: ExportAspectRatio::Landscape16x9,
                    theme: "dark".into(),
                    privacy: ExportPrivacyOptions::default(),
                    card_data_url: None,
                },
            )
            .unwrap();
            assert!(res.verified);
            assert!(res.bytes_written > 0);
        }

        let pdf_bytes = fs::read(tmp.path().join("out.pdf")).unwrap();
        assert!(pdf_bytes.starts_with(b"%PDF-1.4"));
    }

    #[test]
    fn writes_and_verifies_zip_archive() {
        let tmp = TempDir::new().unwrap();
        let zip_path = tmp.path().join("bundle.zip");
        let res = export_batch_zip(&BatchExportRequest {
            output_path: zip_path.to_string_lossy().to_string(),
            files: vec![
                shared_models::BatchExportFile {
                    filename: "hello.txt".into(),
                    data_base64: base64::engine::general_purpose::STANDARD.encode(b"git wrapped"),
                },
                shared_models::BatchExportFile {
                    filename: "card.svg".into(),
                    data_base64: base64::engine::general_purpose::STANDARD.encode(b"<svg></svg>"),
                },
            ],
        })
        .unwrap();
        assert!(res.verified);
        let bytes = fs::read(&zip_path).unwrap();
        assert!(bytes.starts_with(b"PK\x03\x04"));
    }
}
