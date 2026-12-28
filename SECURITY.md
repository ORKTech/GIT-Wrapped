# Security Policy

## Local-First Design

Git Wrapped processes Git repositories **locally and read-only** on the user's machine. It does not upload repository contents, execute repository hooks/scripts, or require remote authentication.

## Reporting a Vulnerability

If you discover a security vulnerability (for example, path handling, export redaction bypass, or dependency issue), please **do not** open a public issue with exploit details.

Instead, report it privately via GitHub Security Advisories on the repository.

Please include:
- A clear description of the issue and potential impact.
- Reproduction steps or a minimal proof of concept.
- Your OS, Git Wrapped version, and build target.
