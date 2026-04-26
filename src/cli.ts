#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { Command } from "commander";
import { scanProject } from "./scanner.js";
import { buildSystemPrompt, buildUserPrompt } from "./prompt.js";
import type { GenerationMode } from "./types.js";
import { checkOllamaRunning, generate } from "./ollama.js";
import type { GenerateOptions } from "./types.js";

import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pkg = require("../package.json") as { version: string };

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "svg";
}

const program = new Command();

program
  .name("svgweaver")
  .description("Generate high-quality SVGs from your project context using local Ollama models")
  .version(pkg.version, "-v, --version")
  .argument("<prompt>", "Description of the SVG to generate")
  .option("-o, --output <path>", "Output file path (default: .svgweaver/output/<slugified-prompt>.svg)")
  .option("-m, --model <model>", "Ollama model to use", "qwen3-coder:30b")
  .option("--temperature <n>", "Creativity level (0.0-1.0). Lower = more precise, higher = more creative", (v) => parseFloat(v), 0.3)
  .option("--top-p <n>", "Top-p sampling (0.0-1.0). Lower = more focused output", (v) => parseFloat(v), 0.9)
  .option("--retry <n>", "Number of self-correction retries on validation failure", (v) => parseInt(v, 10), 2)
  .option(
    "--max-tokens <n>",
    "Maximum characters of project context to include",
    (v) => {
      const n = parseInt(v, 10);
      if (isNaN(n) || n < 0) throw new Error("--max-tokens must be a positive integer");
      return n;
    },
    4000
  )
  .option("--dry-run", "Print the assembled prompt without calling Ollama")
  .option("--mode <mode>", "Generation mode: icon (centered, bold, simple), creative (layered, gradients, scenes), or auto (detect from prompt)", "auto")
  .action(async (prompt: string, opts: { output?: string; model: string; maxTokens: number; dryRun: boolean; temperature: number; topP: number; retry: number; mode: GenerationMode }) => {
    const projectDir = process.cwd();

    const outputPath = opts.output
      ? path.resolve(projectDir, opts.output)
      : path.resolve(projectDir, ".svgweaver", "output", `${slugify(prompt)}.svg`);

    process.stderr.write("Scanning project context...\n");
    const context = await scanProject(projectDir, opts.maxTokens, {
      maxFiles: 250,
      maxDepth: 8,
      progressEvery: 100,
      logger: (message) => process.stderr.write(`${message}\n`),
    });

    const systemPrompt = buildSystemPrompt(opts.mode, prompt);
    const userPrompt = buildUserPrompt(prompt, context, opts.mode);

    if (opts.dryRun) {
      console.log("=== SYSTEM PROMPT ===");
      console.log(systemPrompt);
      console.log("\n=== USER PROMPT ===");
      console.log(userPrompt);
      process.exit(0);
    }

    process.stderr.write("Checking Ollama connection...\n");
    try {
      await checkOllamaRunning();
    } catch (err) {
      console.error(`\nError: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }

    const genOptions: GenerateOptions = {
      temperature: opts.temperature,
      topP: opts.topP,
      maxRetries: opts.retry,
      mode: opts.mode,
    };

    process.stderr.write(`Generating SVG with model "${opts.model}" (mode=${opts.mode}, temp=${opts.temperature}, top_p=${opts.topP})...\n`);
    let svg: string;
    try {
      svg = await generate(opts.model, systemPrompt, userPrompt, genOptions);
    } catch (err) {
      console.error(`\nError: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }

    if (!svg) {
      console.error("\nError: Model returned an empty response. Try rephrasing your prompt.");
      process.exit(1);
    }

    const outputDir = path.dirname(outputPath);
    await fs.promises.mkdir(outputDir, { recursive: true });
    await fs.promises.writeFile(outputPath, svg, "utf-8");
    process.stderr.write(`\nSVG written to: ${outputPath}\n`);
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(`Fatal: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
