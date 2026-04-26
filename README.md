# svgweaver

[![npm version](https://img.shields.io/npm/v/svgweaver?color=0ea5e9&label=npm)](https://www.npmjs.com/package/svgweaver)
[![License: MIT](https://img.shields.io/badge/license-MIT-brightgreen)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](https://github.com/yourusername/svgweaver/blob/main/.github/CONTRIBUTING.md)
[![Powered by Ollama](https://img.shields.io/badge/powered%20by-Ollama-black)](https://ollama.com)

**Generate on-brand SVGs from your project context - entirely on your machine. No API keys. No cloud. No data leaves your desk.**

svgweaver reads your CSS variables, design tokens, Tailwind config, and other design files, then uses a local Ollama model to generate SVGs that match your project's visual language. Two specialized generation modes - **icon** for centered, bold icons, and **creative** for layered scenes and illustrations - ensure high-quality output for any design task.

---

## Demo

```bash
# Icon mode (auto-detected)
svgweave "search icon"
# → Outputs .svgweaver/output/search-icon.svg

# Creative mode (auto-detected)
svgweave "sunset over mountains"
# → Outputs .svgweaver/output/sunset-over-mountains.svg

# Force creative mode
svgweave "mountain lake reflection" --mode creative --model qwen2.5:7b
```

---

## How it works

1. **Scans** your project for design-relevant files (CSS variables, Tailwind config, design tokens, README)
2. **Bundles** those files into a prompt as context
3. **Calls** your local Ollama model with a mode-optimized system prompt
4. **Validates** the output (checks for unclosed tags, missing viewBox, forbidden elements)
5. **Auto-corrects** on failure - feeds errors back to the model for self-correction
6. **Writes** the generated SVG to `.svgweaver/output/` with a slugified filename

Everything runs locally. See [docs/how-it-works.md](docs/how-it-works.md) for a detailed breakdown.

---

## Installation

**Prerequisites:**
- Node.js >= 18
- [Ollama](https://ollama.com/download) installed and running

**Pull a model** (choose one):

```bash
# Recommended — coding-specific, excellent for SVG/XML structured output
ollama pull qwen3-coder:30b

# Lightweight option for lower-RAM systems
ollama pull qwen2.5:7b
```

**Install svgweaver globally:**

```bash
npm install -g svgweaver
```

**Or from the repo:**

```bash
cd svgweaver
npm install
npm run build
npm link
```

**Or run without installing:**

```bash
npx svgweave "a logo icon for my app"
```

---

## Usage

```
svgweave <prompt> [options]
```

### Basic

```bash
# Generate an icon (auto-detected) — saved to .svgweaver/output/search-icon.svg
svgweave "search icon"

# Generate a scene (auto-detected) — saved to .svgweaver/output/sunset-over-mountains.svg
svgweave "sunset over mountains"

# Custom output path
svgweave "a dashboard chart placeholder" --output src/assets/chart.svg

# Force icon mode
svgweave "minimalist leaf" --mode icon

# Force creative mode
svgweave "ocean waves at dusk" --mode creative

# Use a different model
svgweave "a simple arrow icon" --model hemanth/svgdesigner

# Adjust creativity (lower = more precise, higher = more creative)
svgweave "sunset landscape" --temperature 0.5 --top-p 0.95

# Limit context to the most important files
svgweave "a logo" --max-tokens 1000

# Increase retry attempts for self-correction
svgweave "complex cityscape" --retry 4

# Inspect the prompt without calling Ollama
svgweave "a logo" --dry-run
```

### Generation Modes

| Mode | Best for | Stroke width | Colors | Layout | Temperature |
|------|----------|-------------|--------|--------|-------------|
| `icon` | Icons, logos, symbols, glyphs | 8-16 bold strokes or solid fills | 1-2 max | Centered at (100,100), within 140×140 box | Clamped ≤ 0.2 |
| `creative` | Scenes, illustrations, landscapes | Variable (1-4) | 4-8 | Full viewBox, layered back-to-front | As specified |
| `auto` (default) | - | Detects from prompt keywords | - | - | - |

**Auto-detection keywords** that trigger `icon` mode:
`icon`, `logo`, `symbol`, `glyph`, `badge`, `arrow`, `check`, `close`, `gear`, `heart`, `star`, `bell`, `mail`, `phone`, `download`, `upload`, `share`, `bookmark`, `flag`, `play`, `pause`, `stop`, `menu`, `filter`, `search`, `settings`, `user`, `home`, `save`, `print`, `zoom`, `refresh`, `edit`, `copy`, `paste`, `cut`, `trash`, `lock`, `unlock`, `eye`, `plus`, `minus`

Anything not matching these keywords defaults to `creative` mode.

### Options

| Flag | Default | Description |
|---|---|---|
| `--output <path>` | `.svgweaver/output/<slug>.svg` | Output file path |
| `--mode <mode>` | `auto` | Generation mode: `icon`, `creative`, or `auto` |
| `--model <model>` | `qwen3-coder:30b` | Ollama model to use |
| `--temperature <n>` | `0.3` | Creativity level (0.0-1.0). Lower = more precise |
| `--top-p <n>` | `0.9` | Top-p sampling (0.0-1.0). Lower = more focused |
| `--retry <n>` | `2` | Number of self-correction retries on validation failure |
| `--max-tokens <n>` | `4000` | Max characters of project context |
| `--dry-run` | - | Print prompt without calling Ollama |
| `-v, --version` | - | Print version |
| `-h, --help` | - | Show help |

---

## Model Recommendations

svgweaver works with any Ollama model, but **coding-specific models produce the best SVGs** because SVG is structured markup — coding models are trained on syntax correctness, nested tags, and attribute formatting.

| Model | Size | RAM Needed | Best for | Command |
|---|---|---|---|---|
| **qwen3-coder:30b** | ~19 GB | ~24 GB | **Recommended.** MoE (3.3B active params). Trained on 7.5T tokens (70% code). Excellent at structured markup like SVG/XML. 256K context. | `ollama pull qwen3-coder:30b` |
| **qwen3-coder-next** | ~52 GB | ~56 GB | More specialized agentic coding model. 80B total params, 3B active (MoE). Reinforcement learning on 800K coding tasks. | `ollama pull qwen3-coder-next` |
| **qwen3:30b** | ~19 GB | ~24 GB | General-purpose MoE model. Strong at code/math but less specialized than qwen3-coder. | `ollama pull qwen3:30b` |
| **qwen3-coder:480b-cloud** | Cloud only | — | Most powerful coding model in the Qwen series. Requires Ollama cloud access. | `ollama pull qwen3-coder:480b-cloud` |
| **hemanth/svgdesigner** | ~3.8 GB | ~8 GB | Purpose-built for SVG but older architecture. Works well with streaming fix. | `ollama pull hemanth/svgdesigner` |
| **qwen2.5:7b** | ~4.7 GB | ~8 GB | Lightweight option. Good for systems with limited RAM. Follows instructions reasonably well. | `ollama pull qwen2.5:7b` |

**Why coding models > general models for SVG:**
- SVG is structured code, not prose — coding models are trained specifically on syntax correctness
- They follow formatting instructions much more precisely
- They understand nested tags, attributes, and hierarchical structure naturally
- They're less likely to hallucinate or add text outside the output format
- They're trained on millions of code samples including XML/HTML/JSON patterns

> **Note:** Earlier versions of svgweaver had a bug where `stream: false` mode caused the process to hang silently for up to 120 seconds. This has been fixed - all models now use streaming output with live progress feedback.

---

## Project context

svgweaver automatically picks up these files (highest priority first):

| File pattern | Why it matters |
|---|---|
| `tailwind.config.*` | Color palette, font families |
| `tokens.json`, `design-tokens.json` | W3C design token colors and scales |
| `variables.css`, `_variables.scss`, `brand.css` | CSS custom properties |
| `theme.json`, `colors.json` | Theme configuration |
| `README.md` | Project description and brand language |
| `package.json` | Project name and metadata |
| Any `.css`, `.scss`, `.json`, `.yaml` | General styling context |

### .svgweaverignore

Exclude files or directories the same way as `.gitignore`:

```gitignore
# .svgweaverignore
src/
tests/
*.test.ts
generated/
```

Built-in ignores (always applied): `node_modules`, `dist`, `build`, lock files, binaries, media files, fonts, audio/video files.

---

## Configuration

See [docs/configuration.md](docs/configuration.md) for the full reference.

---

## Troubleshooting

See [docs/troubleshooting.md](docs/troubleshooting.md) for common issues and fixes.

### Common issues

**SVG shows a checkerboard pattern** - The model generated an `<image>` tag referencing a file that doesn't exist. svgweaver now strips `<image>` tags and explicitly forbids them in the system prompt. If this still happens, add the referenced filename to your `.svgweaverignore`.

**Icon looks wrong or scene is miscomposed** - Try forcing the mode explicitly: `--mode icon` or `--mode creative`. If the result is still poor, increase retries: `--retry 4` for more self-correction attempts.

**Output has text labels like "Sunset" or "Mountain"** - This should not happen with the current prompt, but if it does, run with `--mode creative` and ensure you're using a recent version.

**Model generates curved paths that render incorrectly** - svgweaver's validation now flags path commands with curves (C/S/Q/T/A). The self-correction loop will retry with straight-line-only paths.

---

## Examples

The [`examples/`](examples/) directory contains sample projects:

   - [**tailwind-project**](examples/tailwind-project/) - Tailwind CSS config and CSS custom properties
   - [**design-tokens**](examples/design-tokens/) - W3C-format design token JSON

```bash
cd examples/tailwind-project
svgweave "a logo mark using my brand blue"
```

---

## Roadmap

These are ideas we're excited about. Contributions welcome!

   - **Watch mode** - `svgweave --watch` to regenerate on file change
   - **Config file** - `svgweaver.config.js` for persistent defaults (output path, model, token limit, mode)
   - **Interactive mode** - iterative prompt refinement in the terminal
   - **SVG optimization** - post-generation pass with `svgo` to clean up output
   - **Multi-output** - generate multiple variations in one run
   - **Custom system prompt** - `--system-prompt <file>` to override the built-in prompt

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](.github/CONTRIBUTING.md) before opening a PR.

```bash
git clone https://github.com/yourusername/svgweaver.git
cd svgweaver
npm install
npm run build
node dist/cli.js "a test icon"
```

---

## License

[MIT](LICENSE) - © 2026 svgweaver contributors
