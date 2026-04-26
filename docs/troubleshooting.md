# Troubleshooting

## "Ollama is not reachable"

svgweaver couldn't connect to `http://localhost:11434`.

**Fix:**
```bash
# 1. Make sure Ollama is installed
#    https://ollama.com/download

# 2. Start the Ollama server
ollama serve

# 3. In a new terminal, verify it's running
curl http://localhost:11434/api/tags
```

## "Model not found"

The model hasn't been pulled yet.

```bash
ollama pull hemanth/svgdesigner
```

To list all locally available models:
```bash
ollama list
```

## "Model returned an empty response"

The model generated no output. This can happen if:
- The prompt is very short or ambiguous — try being more descriptive
- The model timed out — svgweaver waits up to 120 seconds; on slow hardware the first run after a cold start can exceed this

Try with `--dry-run` first to inspect the prompt:
```bash
svgweaver "your prompt" --dry-run
```

## Output is not valid SVG

The model wrapped its output in markdown fences or added explanation text. svgweaver attempts to extract `<svg>...</svg>` automatically, but if the extraction fails the raw text is written instead.

**Fix:** Try rephrasing your prompt to be more specific, or use a different model:
```bash
svgweaver "a circular arrow icon, SVG only" --model hemanth/svgdesigner
```

## Context is too large / too small

- **Too large:** Lower `--max-tokens` to send less context. This can speed up generation.
  ```bash
  svgweaver "a logo" --max-tokens 1000
  ```
- **Too small:** Raise `--max-tokens` or add a `.svgweaverignore` to exclude irrelevant files so the important design files make it in under the limit.

## Nothing relevant is being picked up from my project

Run with `--dry-run` and inspect the `USER PROMPT` section — the `<project_context>` block shows exactly what files were included:

```bash
svgweaver "test" --dry-run
```

If your design files are missing, check your `.svgweaverignore` — you may be accidentally excluding them.
