# Contributing to svgweaver

Thank you for your interest in contributing! svgweaver is an open source project and we welcome contributions of all kinds — bug reports, feature requests, documentation improvements, and code.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Making Changes](#making-changes)
- [Submitting a Pull Request](#submitting-a-pull-request)
- [Issue Guidelines](#issue-guidelines)

## Code of Conduct

This project follows our [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you agree to uphold it.

## Getting Started

1. **Fork** the repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/svgweaver.git
   cd svgweaver
   ```
3. Add the upstream remote:
   ```bash
   git remote add upstream https://github.com/yourusername/svgweaver.git
   ```

## Development Setup

**Prerequisites:**
- Node.js >= 18
- npm >= 9
- [Ollama](https://ollama.com/download) installed and running
- The `hemanth/svgdesigner` model pulled:
  ```bash
  ollama pull hemanth/svgdesigner
  ```

**Install dependencies:**
```bash
npm install
```

**Build:**
```bash
npm run build
```

**Run locally without installing:**
```bash
node dist/cli.js "a simple logo"
```

**Watch mode during development:**
```bash
npm run dev
```

**Type-check without building:**
```bash
npm run typecheck
```

## Making Changes

- Create a new branch for your work:
  ```bash
  git checkout -b feat/my-feature
  ```
- Keep commits focused. One logical change per commit.
- Follow the existing code style (TypeScript strict mode, ESM).
- If you add a new flag or behavior, update `README.md` and `CHANGELOG.md`.
- For bug fixes, add a note to `CHANGELOG.md` under `[Unreleased]`.

## Submitting a Pull Request

1. Push your branch to your fork.
2. Open a PR against `main` in the upstream repository.
3. Fill out the pull request template.
4. A maintainer will review your PR. Please be responsive to feedback.

PRs are merged via squash-and-merge to keep the commit history clean.

## Issue Guidelines

- **Bugs:** Use the Bug Report template. Include your OS, Node version, Ollama version, and the exact command you ran.
- **Features:** Use the Feature Request template. Describe the use case, not just the implementation.
- **Questions:** Open a Discussion rather than an Issue.

We try to respond to all issues within a week. Thank you for helping make svgweaver better!
