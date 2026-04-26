# How svgweaver works

## Overview

```
your project directory
        │
        ▼
  [context scanner]          reads CSS, tokens, config files
        │
        ▼
  [prompt builder]           wraps context + user prompt
        │
        ▼
  [Ollama REST API]          POST /api/chat → hemanth/svgdesigner
        │
        ▼
  [SVG extractor]            strips markdown fences, validates tags
        │
        ▼
      output.svg
```

## Step 1 — Context scanning

svgweaver walks your current directory recursively, applying ignore rules from:
- Built-in ignore list (node_modules, build output, binaries, lock files)
- Your `.svgweaverignore` file (if present)

It prioritizes design-relevant files: Tailwind configs, CSS custom property files, design token JSON files, and README. Files are concatenated with filename headers and truncated at the `--max-tokens` character limit.

## Step 2 — Prompt assembly

The context is injected into a structured prompt sent to Ollama:

```
[system]  You are an expert SVG designer...
[user]    <project_context>...</project_context>
          Using this context, create an SVG for: "your prompt here"
```

The system prompt instructs the model to output raw SVG only — no markdown, no explanation.

## Step 3 — Ollama call

svgweaver calls `POST http://localhost:11434/api/chat` with `stream: false`. The 120-second timeout accommodates slower hardware. If Ollama isn't running, a descriptive error with setup instructions is shown instead of a raw connection error.

## Step 4 — SVG extraction

The raw model output is cleaned up:
- Markdown code fences (` ```svg `) are stripped if present
- The `<svg>...</svg>` tag is located via regex if there's surrounding text
- The result is written to the output file

## Step 5 — Output

The SVG is written to disk (default `./output.svg`). Open it in any browser, Figma, or SVG editor.
