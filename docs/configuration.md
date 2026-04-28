# Configuration

## svgweaver.config.js

Place a `svgweaver.config.js` file in your project root (or any parent directory) to set persistent defaults. svgweaver walks up the directory tree to find it. CLI flags override config values.

**Example `svgweaver.config.js`:**

```js
module.exports = {
  output: "src/assets/svg",   // default output directory
  model: "qwen3-coder:30b",   // Ollama model
  maxTokens: 8000,            // max context characters
  mode: "icon",               // icon | creative | auto
};
```

All fields are optional — unspecified fields fall back to svgweaver's built-in defaults.

## CLI flags

| Flag | Default | Description |
|---|---|---|
| `--output <path>` | `output.svg` | Path to write the generated SVG |
| `--model <model>` | `hemanth/svgdesigner` | Ollama model to use |
| `--max-tokens <n>` | `4000` | Max characters of project context included in the prompt |
| `--dry-run` | `false` | Print the assembled prompt without calling Ollama |
| `-v, --version` | — | Print the installed version |

## .svgweaverignore

Place a `.svgweaverignore` file in your project root to control which files are included in the context. It uses the same syntax as `.gitignore`.

svgweaver ships with a set of built-in ignores (binaries, lock files, build output) that apply even without a custom ignore file.

**Example `.svgweaverignore`:**
```
# Keep it focused on design files
src/
tests/
*.test.ts
*.spec.ts
```

## Context priority

svgweaver scans files in this order of priority:

1. **Design-adjacent files first:** `tailwind.config.*`, `tokens.json`, `design-tokens.json`, `colors.json`, CSS variable files (`variables.css`, `_variables.scss`, `brand.css`, etc.)
2. **Project meta:** `README.md`, `package.json`
3. **Everything else** that matches a relevant extension and passes ignore rules

Files are included until the `--max-tokens` character budget is exhausted. Individual files over 100 KB are skipped.

## Choosing a model

The default model `hemanth/svgdesigner` is specifically fine-tuned to output clean SVG. You can experiment with other Ollama models:

```bash
svgweaver "a logo" --model llama3.2
svgweaver "a logo" --model mistral
```

Results will vary — models not trained on SVG may need more prompt guidance.
