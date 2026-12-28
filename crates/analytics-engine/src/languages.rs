use std::path::Path;

/// Detected language metadata for a file path.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DetectedLanguage {
    pub name: &'static str,
    pub color: &'static str,
    /// True when the extension can map to multiple languages or is ambiguous (e.g., `.h`, `.m`, `.sql`).
    pub is_ambiguous: bool,
}

/// Returns true for vendored, generated, lockfile, or minified paths that should not skew language stats.
pub fn is_generated_or_vendored(path: &str) -> bool {
    let lower = path.to_lowercase().replace('\\', "/");

    let ignored_segments = [
        "/node_modules/",
        "node_modules/",
        "/vendor/",
        "vendor/",
        "/dist/",
        "dist/",
        "/target/",
        "target/",
        "/.next/",
        ".next/",
        "/build/",
        "build/",
        "/__pycache__/",
        "__pycache__/",
        "/Pods/",
        "/.git/",
    ];
    if ignored_segments.iter().any(|seg| lower.contains(seg)) {
        return true;
    }

    let filename = lower.rsplit('/').next().unwrap_or(&lower);
    let ignored_files = [
        "package-lock.json",
        "pnpm-lock.yaml",
        "yarn.lock",
        "cargo.lock",
        "poetry.lock",
        "pipfile.lock",
        "composer.lock",
        "gemfile.lock",
        "go.sum",
        "flake.lock",
        "bun.lockb",
    ];
    if ignored_files.contains(&filename) {
        return true;
    }

    filename.ends_with(".min.js")
        || filename.ends_with(".min.css")
        || filename.ends_with(".bundle.js")
        || filename.ends_with(".generated.ts")
        || filename.ends_with(".generated.rs")
        || filename.ends_with(".pb.go")
        || filename.ends_with(".map")
}

/// Detect programming or markup language from a file path.
/// Returns `None` for unknown extensions, binary assets, or ignored/vendored files.
pub fn detect_language(path: &str) -> Option<DetectedLanguage> {
    if is_generated_or_vendored(path) {
        return None;
    }

    let p = Path::new(path);
    let filename = p
        .file_name()
        .map(|n| n.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    // Special filenames without meaningful extensions
    match filename.as_str() {
        "dockerfile" | "dockerfile.dev" | "dockerfile.prod" => {
            return Some(lang("Docker", "#384d54", false));
        }
        "makefile" | "gnumakefile" => return Some(lang("Makefile", "#427819", false)),
        "cmakelists.txt" => return Some(lang("CMake", "#da3434", false)),
        "cargo.toml" | "pyproject.toml" => return Some(lang("TOML", "#9c4221", false)),
        "justfile" => return Some(lang("Just", "#384d54", false)),
        _ => {}
    }

    let ext = p
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    match ext.as_str() {
        "rs" => Some(lang("Rust", "#f97316", false)),
        "ts" | "mts" | "cts" => Some(lang("TypeScript", "#3178c6", false)),
        "tsx" => Some(lang("TypeScript", "#3178c6", false)),
        "js" | "mjs" | "cjs" => Some(lang("JavaScript", "#facc15", false)),
        "jsx" => Some(lang("JavaScript", "#facc15", false)),
        "py" | "pyi" | "pyw" => Some(lang("Python", "#3b82f6", false)),
        "go" => Some(lang("Go", "#06b6d4", false)),
        "java" => Some(lang("Java", "#b07219", false)),
        "kt" | "kts" => Some(lang("Kotlin", "#a855f7", false)),
        "swift" => Some(lang("Swift", "#f05138", false)),
        "c" => Some(lang("C", "#64748b", false)),
        "cpp" | "cc" | "cxx" | "hpp" | "hxx" => Some(lang("C++", "#f43f5e", false)),
        "h" => Some(lang("C/C++ Header", "#94a3b8", true)),
        "cs" => Some(lang("C#", "#22c55e", false)),
        "rb" => Some(lang("Ruby", "#cc342d", false)),
        "php" => Some(lang("PHP", "#777bb4", false)),
        "dart" => Some(lang("Dart", "#00b4ab", false)),
        "scala" | "sc" => Some(lang("Scala", "#dc322f", false)),
        "zig" => Some(lang("Zig", "#f7a41d", false)),
        "lua" => Some(lang("Lua", "#000080", false)),
        "r" => Some(lang("R", "#198ce7", false)),
        "sh" | "bash" | "zsh" => Some(lang("Shell", "#89e051", false)),
        "ps1" | "psm1" => Some(lang("PowerShell", "#012456", false)),
        "sql" => Some(lang("SQL", "#e38c00", true)),
        "html" | "htm" => Some(lang("HTML", "#e34c26", false)),
        "css" => Some(lang("CSS", "#563d7c", false)),
        "scss" | "sass" => Some(lang("SCSS", "#c6538c", false)),
        "vue" => Some(lang("Vue", "#41b883", false)),
        "svelte" => Some(lang("Svelte", "#ff3e00", false)),
        "json" | "jsonc" => Some(lang("JSON", "#292929", false)),
        "yaml" | "yml" => Some(lang("YAML", "#cb171e", false)),
        "toml" => Some(lang("TOML", "#9c4221", false)),
        "xml" => Some(lang("XML", "#0060ac", false)),
        "md" | "mdx" => Some(lang("Markdown", "#083fa1", false)),
        "graphql" | "gql" => Some(lang("GraphQL", "#e10098", false)),
        "proto" => Some(lang("Protobuf", "#4d76a4", false)),
        "tf" | "hcl" => Some(lang("Terraform", "#7b42bc", false)),
        "nix" => Some(lang("Nix", "#7e7eff", false)),
        "ex" | "exs" => Some(lang("Elixir", "#6e4a7e", false)),
        "hs" => Some(lang("Haskell", "#5e5086", false)),
        "clj" | "cljs" => Some(lang("Clojure", "#db5855", false)),
        "m" => Some(lang("Objective-C / MATLAB", "#438eff", true)),
        "sol" => Some(lang("Solidity", "#aa6746", false)),
        _ => None,
    }
}

fn lang(name: &'static str, color: &'static str, is_ambiguous: bool) -> DetectedLanguage {
    DetectedLanguage {
        name,
        color,
        is_ambiguous,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_common_languages() {
        assert_eq!(detect_language("src/main.rs").unwrap().name, "Rust");
        assert_eq!(detect_language("src/App.tsx").unwrap().name, "TypeScript");
        assert_eq!(detect_language("Dockerfile").unwrap().name, "Docker");
        assert!(detect_language("include/foo.h").unwrap().is_ambiguous);
    }

    #[test]
    fn skips_lockfiles_and_vendored_paths() {
        assert!(detect_language("node_modules/pkg/index.js").is_none());
        assert!(detect_language("pnpm-lock.yaml").is_none());
        assert!(detect_language("Cargo.lock").is_none());
        assert!(detect_language("dist/app.min.js").is_none());
    }
}
