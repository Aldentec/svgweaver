import type { GenerateOptions, OllamaChatRequest, OllamaChatResponse } from "./types.js";

const OLLAMA_BASE_URL = "http://localhost:11434";

export async function checkOllamaRunning(): Promise<void> {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    const hint =
      err instanceof Error && err.name === "TimeoutError"
        ? "Connection timed out."
        : `${err instanceof Error ? err.message : String(err)}`;

    throw new Error(
      `Ollama is not reachable at ${OLLAMA_BASE_URL}.\n` +
        `  ${hint}\n\n` +
        `  To fix this:\n` +
        `    1. Install Ollama: https://ollama.com/download\n` +
        `    2. Start it:       ollama serve\n` +
        `    3. Pull the model: ollama pull qwen3-coder:30b\n`
    );
  }
}

export async function generate(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  options: GenerateOptions = { temperature: 0.3, topP: 0.9, maxRetries: 2, mode: "auto" }
): Promise<string> {
  let lastError: string | null = null;

  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    if (attempt > 0) {
      process.stderr.write(`\nAttempt ${attempt + 1}/${options.maxRetries + 1} (validating output)...\n`);
    }

    const validationContext =
      attempt > 0 && lastError
        ? `\n\n=== PREVIOUS OUTPUT FAILED VALIDATION ===\nThe previous SVG had these errors:\n${lastError}\n\nGenerate a corrected SVG that fixes ALL of the above errors.`
        : "";

    const effectiveUserPrompt = userPrompt + validationContext;

    let svg: string;
    try {
      svg = await generateOnce(model, systemPrompt, effectiveUserPrompt, options);
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      continue;
    }

    if (!svg) {
      lastError = "Model returned empty content";
      continue;
    }

    const validation = validateSvg(svg);
    if (validation.valid) {
      if (validation.warnings.length > 0) {
        process.stderr.write(`\nWarnings: ${validation.warnings.join("; ")}\n`);
      }
      return svg;
    }

    lastError = validation.errors.join("; ");
  }

  throw new Error(`SVG generation failed after ${options.maxRetries + 1} attempts. Last error: ${lastError}`);
}

async function generateOnce(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  options: GenerateOptions
): Promise<string> {
    const body: OllamaChatRequest = {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      stream: true,
      options: {
        temperature: options.mode === "icon" ? Math.min(options.temperature, 0.2) : options.temperature,
        top_p: options.mode === "icon" ? Math.min(options.topP, 0.7) : options.topP,
        num_ctx: 8192,
      },
    };

  let res: Response;
  try {
    res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    });
  } catch (err) {
    throw new Error(
      `Request to Ollama failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 404) {
      throw new Error(
        `Model "${model}" not found.\n` +
          `  Pull it first: ollama pull ${model}\n`
      );
    }
    throw new Error(`Ollama returned HTTP ${res.status}: ${text}`);
  }

  if (!res.body) {
    throw new Error("Ollama returned an empty response body.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let tokenCount = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const chunk = JSON.parse(line) as OllamaChatResponse;
          if (chunk.message?.content) {
            content += chunk.message.content;
            tokenCount += 1;
            if (tokenCount % 20 === 0) {
              process.stderr.write(".");
            }
          }
        } catch {
          // skip malformed NDJSON lines
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (tokenCount > 0) process.stderr.write("\n");

  return extractSvg(content);
}

interface SvgValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

function validateSvg(svg: string): SvgValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!svg.startsWith("<svg")) {
    errors.push("SVG does not start with <svg> tag");
  }

  if (!svg.endsWith("</svg>")) {
    errors.push("SVG does not end with </svg> tag");
  }

  if (!svg.includes("xmlns=")) {
    errors.push("Missing xmlns attribute");
  }

  if (!svg.includes("viewBox=")) {
    errors.push("Missing viewBox attribute");
  }

  const openTags = svg.match(/<(svg|rect|circle|ellipse|line|polygon|polyline|path|text|g|defs|linearGradient|radialGradient|stop|tspan|use)\b[^>]*\/?>/gi);
  const selfClosingTags = svg.match(/<(svg|rect|circle|ellipse|line|polygon|polyline|path|text|g|defs|linearGradient|radialGradient|stop|tspan|use)\b[^>]*\/>/gi);
  const closeTags = svg.match(/<\/(svg|rect|circle|ellipse|line|polygon|polyline|path|text|g|defs|linearGradient|radialGradient|stop|tspan|use)>/gi);

  const selfClosingCount = selfClosingTags ? selfClosingTags.length : 0;
  const openCount = openTags ? openTags.length - selfClosingCount : 0;
  const closeCount = closeTags ? closeTags.length : 0;

  if (openCount > closeCount) {
    errors.push(`Unclosed tags: found ${openCount} opening tags but only ${closeCount} closing tags`);
  }

  if (svg.includes("<image")) {
    errors.push("Contains forbidden <image> element (external file reference)");
  }

  if (svg.match(/path\s[^>]*[CSQTAcsqta]/)) {
    warnings.push("Path uses curve commands (C/S/Q/T/A) which may render incorrectly");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function extractSvg(raw: string): string {
  const fenceMatch = raw.match(/```(?:svg|xml)?\s*([\s\S]*?)```/i);
  let svg = fenceMatch?.[1]?.trim() ?? raw.trim();

  const svgMatch = svg.match(/<svg[\s\S]*<\/svg>/i);
  if (svgMatch?.[0]) svg = svgMatch[0].trim();

  svg = svg.replace(/<image\b[^>]*\/?\s*>\s*(?:<\/image>)?/gi, "");

  return svg;
}
