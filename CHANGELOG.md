# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] — 2026-04-21

### Added
- Initial release of svgweaver
- CLI entry point: `svgweaver "<prompt>"`
- Project context scanning with priority ordering for design files (Tailwind config, CSS tokens, design token JSON, README)
- `.svgweaverignore` support with built-in defaults (node_modules, build output, binaries, lock files)
- Ollama integration via `POST /api/chat` with `hemanth/svgdesigner` as the default model
- SVG extraction that strips markdown fences from model output
- Pre-flight Ollama connectivity check with descriptive setup instructions on failure
- `--output <path>` flag for custom output file path
- `--model <model>` flag to override the Ollama model
- `--max-tokens <n>` flag to control how much project context is included
- `--dry-run` flag to inspect the assembled prompt without calling Ollama
- Example projects: Tailwind CSS project and W3C design tokens project
- Documentation: configuration reference, how-it-works, troubleshooting guide
- GitHub community files: CONTRIBUTING, CODE_OF_CONDUCT, issue templates, PR template, FUNDING

[Unreleased]: https://github.com/yourusername/svgweaver/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/yourusername/svgweaver/releases/tag/v0.1.0
