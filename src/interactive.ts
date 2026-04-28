import * as readline from "readline";
import { EventEmitter, createEmitter } from "./events.js";
import type {
  Event,
  InputEventPayload,
  ProgressEventPayload,
  OutputEventPayload,
  ErrorEventPayload,
  CompleteEventPayload,
  RetryEventPayload,
  StatusEventPayload,
  InfoEventPayload,
} from "./events.js";
import { checkOllamaRunning, generate } from "./ollama.js";
import { scanProject } from "./scanner.js";
import { buildSystemPrompt, buildUserPrompt } from "./prompt.js";
import type { GenerateOptions, GenerationMode } from "./types.js";
import type { ProjectFile } from "./types.js";

export interface InteractiveOptions {
  projectDir: string;
  model: string;
  maxTokens: number;
  temperature: number;
  topP: number;
  maxRetries: number;
  mode: GenerationMode;
  onEvent?: (event: Event) => void;
}

interface HistoryEntry {
  prompt: string;
  svg?: string;
  path?: string;
  timestamp: number;
  success: boolean;
}

interface CommandHandler {
  name: string;
  alias: string;
  description: string;
  execute: (args: string[], ctx: InteractiveContext) => Promise<void>;
}

interface InteractiveContext {
  emitter: EventEmitter;
  options: InteractiveOptions;
  history: HistoryEntry[];
  isGenerating: boolean;
  currentFiles: ProjectFile[];
}

const COMMANDS: CommandHandler[] = [
  {
    name: "generate",
    alias: "g",
    description: "Generate SVG from text prompt",
    execute: async (args, ctx) => {
      const prompt = args.join(" ");
      if (!prompt.trim()) {
        ctx.emitter.emit("error", { message: "Usage: /generate <prompt>", code: "INVALID_ARGS", retryable: false } satisfies ErrorEventPayload);
        ctx.emitter.emit("prompt", { message: "Enter a description of the SVG to generate:" } satisfies { message: string; defaultValue?: string });
        return;
      }
      await executeGeneration(prompt, ctx);
    },
  },
  {
    name: "clear",
    alias: "c",
    description: "Clear the terminal screen",
    execute: async (_, ctx) => {
      console.clear();
      ctx.emitter.emit("info", { message: "Screen cleared" } satisfies InfoEventPayload);
      ctx.emitter.emit("status", { message: "Ready", state: "idle" } satisfies StatusEventPayload);
    },
  },
  {
    name: "history",
    alias: "h",
    description: "Show generation history",
    execute: async (_, ctx) => {
      if (ctx.history.length === 0) {
        ctx.emitter.emit("info", { message: "No history yet. Generate SVGs to build history." } satisfies InfoEventPayload);
        return;
      }
      console.log("\n=== Generation History ===");
      ctx.history.forEach((entry, i) => {
        const status = entry.success ? "✓" : "✗";
        const time = new Date(entry.timestamp).toLocaleTimeString();
        console.log(`${i + 1}. [${time}] ${status} ${entry.prompt}`);
        if (entry.path) console.log(`   → ${entry.path}`);
      });
      console.log("");
    },
  },
  {
    name: "mode",
    alias: "m",
    description: "Set generation mode (icon|creative|auto)",
    execute: async (args, ctx) => {
      const mode = args[0]?.toLowerCase() ?? "";
      if (!["icon", "creative", "auto"].includes(mode)) {
        ctx.emitter.emit("error", { message: "Usage: /mode <icon|creative|auto>", code: "INVALID_ARGS", retryable: false } satisfies ErrorEventPayload);
        return;
      }
      ctx.options.mode = mode as GenerationMode;
      ctx.emitter.emit("info", { message: `Mode set to: ${mode}` } satisfies InfoEventPayload);
    },
  },
  {
    name: "model",
    alias: "mod",
    description: "Set Ollama model",
    execute: async (args, ctx) => {
      const model = args[0];
      if (!model) {
        ctx.emitter.emit("error", { message: "Usage: /model <model-name>", code: "INVALID_ARGS", retryable: false } satisfies ErrorEventPayload);
        return;
      }
      ctx.options.model = model;
      ctx.emitter.emit("info", { message: `Model set to: ${model}` } satisfies InfoEventPayload);
    },
  },
  {
    name: "settings",
    alias: "s",
    description: "Show current settings",
    execute: async (_, ctx) => {
      console.log("\n=== Current Settings ===");
      console.log(`  Model:        ${ctx.options.model}`);
      console.log(`  Mode:         ${ctx.options.mode}`);
      console.log(`  Temperature:  ${ctx.options.temperature}`);
      console.log(`  Top-P:        ${ctx.options.topP}`);
      console.log(`  Max Tokens:   ${ctx.options.maxTokens}`);
      console.log(`  Retries:      ${ctx.options.maxRetries}`);
      console.log("");
    },
  },
  {
    name: "help",
    alias: "?",
    description: "Show available commands",
    execute: async (_, ctx) => {
      console.log("\n=== SVGWeaver Interactive Mode ===");
      console.log("Commands:");
      for (const cmd of COMMANDS) {
        console.log(`  /${cmd.name} (${cmd.alias})  - ${cmd.description}`);
      }
      console.log("\nQuick Generate: Just type your SVG description directly!");
      console.log("  Example: 'a sunset mountain landscape'");
      console.log("");
    },
  },
  {
    name: "exit",
    alias: "quit",
    description: "Exit interactive mode",
    execute: async (_, ctx) => {
      ctx.emitter.emit("info", { message: "Goodbye! Exiting SVGWeaver interactive mode." } satisfies InfoEventPayload);
      ctx.emitter.emit("abort", { reason: "User exited" } satisfies { reason: string });
    },
  },
  {
    name: "retry",
    alias: "r",
    description: "Retry last generation",
    execute: async (_, ctx) => {
      if (ctx.history.length === 0) {
        ctx.emitter.emit("error", { message: "No previous generation to retry", code: "NO_HISTORY", retryable: false } satisfies ErrorEventPayload);
        return;
      }
      const last = ctx.history[ctx.history.length - 1]!;
      if (!last.prompt) {
        ctx.emitter.emit("error", { message: "No previous prompt to retry", code: "NO_PROMPT", retryable: false } satisfies ErrorEventPayload);
        return;
      }
      await executeGeneration(last.prompt, ctx);
    },
  },
];

function isCommand(input: string): boolean {
  return input.startsWith("/");
}

function parseCommand(input: string): { command: string; args: string[] } | null {
  if (!isCommand(input)) return null;
  const trimmed = input.slice(1).trim();
  const parts = trimmed.split(/\s+/);
  const command = parts[0] ?? "";
  return { command: command.toLowerCase(), args: parts.slice(1) };
}

function findCommand(name: string): CommandHandler | undefined {
  return COMMANDS.find(
    (c) => c.name === name || c.alias === name
  );
}

async function executeGeneration(prompt: string, ctx: InteractiveContext): Promise<void> {
  if (ctx.isGenerating) {
    ctx.emitter.emit("error", { message: "Generation already in progress. Wait for it to complete.", code: "BUSY", retryable: false } satisfies ErrorEventPayload);
    return;
  }

  ctx.isGenerating = true;
  ctx.emitter.setState("busy");
  const startTime = Date.now();

  ctx.emitter.emit("input", { text: prompt, raw: prompt } satisfies InputEventPayload);
  ctx.emitter.emit("progress", { message: "Scanning project context...", phase: "scan", percent: 0 } satisfies ProgressEventPayload);

  let context = "";
  try {
    context = await scanProject(ctx.options.projectDir, ctx.options.maxTokens, {
      maxFiles: 250,
      maxDepth: 8,
      progressEvery: 100,
      logger: (msg) => ctx.emitter.emit("progress", { message: msg, phase: "scan", percent: 0 } satisfies ProgressEventPayload),
    });
  } catch (err) {
    ctx.emitter.emit("warning", { message: "Context scan failed, continuing without project context", detail: err instanceof Error ? err.message : String(err) } satisfies { message: string; detail?: string });
  }

  ctx.emitter.emit("progress", { message: "Generating SVG...", phase: "generate", percent: 50 } satisfies ProgressEventPayload);

  let svg: string | null = null;
  let lastError: string | null = null;

  const genOptions: GenerateOptions = {
    temperature: ctx.options.temperature,
    topP: ctx.options.topP,
    maxRetries: ctx.options.maxRetries,
    mode: ctx.options.mode,
  };

  for (let attempt = 0; attempt <= ctx.options.maxRetries; attempt++) {
    if (attempt > 0) {
      ctx.emitter.emit("retry", { attempt: attempt + 1, maxRetries: ctx.options.maxRetries, lastError: lastError ?? undefined } satisfies RetryEventPayload);
      ctx.emitter.emit("progress", { message: `Retry attempt ${attempt + 1}/${ctx.options.maxRetries + 1}...`, phase: "generate", percent: 50 } satisfies ProgressEventPayload);
    }

    try {
      const systemPrompt = buildSystemPrompt(ctx.options.mode, prompt);
      const userPrompt = buildUserPrompt(prompt, context, ctx.options.mode);

      svg = await generate(ctx.options.model, systemPrompt, userPrompt, genOptions);

      if (svg && svg.startsWith("<svg")) {
        ctx.emitter.emit("progress", { message: "SVG generated successfully", phase: "validate", percent: 80 } satisfies ProgressEventPayload);
        break;
      }
      lastError = "Invalid SVG response";
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      ctx.emitter.emit("error", { message: `Generation error: ${lastError}`, code: "GEN_ERROR", retryable: attempt < ctx.options.maxRetries } satisfies ErrorEventPayload);
    }
  }

  if (svg) {
    const outputPath = `.svgweaver/output/${Date.now()}.svg`;
    const outputDir = outputPath.substring(0, outputPath.lastIndexOf("/"));

    try {
      const { default: fs } = await import("fs");
      await fs.promises.mkdir(outputDir, { recursive: true });
      await fs.promises.writeFile(outputPath, svg, "utf-8");
    } catch {
      // write error, continue
    }

    const duration = Date.now() - startTime;
    ctx.emitter.emit("complete", { svg, path: outputPath, duration, attempt: 1 } satisfies CompleteEventPayload);
    ctx.emitter.emit("output", { svg, path: outputPath } satisfies OutputEventPayload);

    ctx.history.push({
      prompt,
      svg,
      path: outputPath,
      timestamp: Date.now(),
      success: true,
    });
  } else {
    ctx.emitter.emit("error", { message: `SVG generation failed after ${ctx.options.maxRetries + 1} attempts: ${lastError}`, code: "FAILED", retryable: false } satisfies ErrorEventPayload);
    ctx.history.push({
      prompt,
      timestamp: Date.now(),
      success: false,
    });
  }

  ctx.isGenerating = false;
  ctx.emitter.setState("idle");
  ctx.emitter.emit("status", { message: "Ready", state: "idle" } satisfies StatusEventPayload);
}

function createReadlineInterface(): readline.Interface {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
    completer: (line: string) => {
      const commands = COMMANDS.map((c) => `/${c.name}`);
      const hits = commands.filter((c) => c.startsWith(line));
      return [hits.length > 0 ? hits : [], line];
    },
  });
}

export async function startInteractive(options: InteractiveOptions): Promise<void> {
  const emitter = createEmitter();

  if (options.onEvent) {
    emitter.on("*", options.onEvent);
  }

  emitter.setState("idle");
  emitter.emit("info", { message: "SVGWeaver Interactive Mode" } satisfies InfoEventPayload);

  try {
    await checkOllamaRunning();
    emitter.emit("info", { message: "Ollama connection verified" } satisfies InfoEventPayload);
  } catch {
    emitter.emit("warning", { message: "Ollama not reachable. Generation may fail until Ollama is running." } satisfies { message: string; detail?: string });
  }

  const history: HistoryEntry[] = [];
  let isGenerating = false;
  let aborted = false;

  emitter.on("abort", () => {
    aborted = true;
  });

  const ctx: InteractiveContext = {
    emitter,
    options,
    history,
    isGenerating: false,
    currentFiles: [],
  };

  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║          SVGWeaver Interactive SVG Generator             ║");
  console.log("╠══════════════════════════════════════════════════════════╣");
  console.log("║  Commands: /help  /generate  /mode  /model  /settings    ║");
  console.log("║  Or just describe the SVG you want to create!            ║");
  console.log("╚══════════════════════════════════════════════════════════╝");
  console.log("");

  const rl = createReadlineInterface();

  const abortController = emitter.createAbortController();

  const promptUser = (): void => {
    if (aborted) {
      rl.close();
      return;
    }
    rl.question("\n➤ ", async (input: string) => {
      const trimmed = input.trim();

      if (!trimmed) {
        promptUser();
        return;
      }

      if (isCommand(trimmed)) {
        const parsed = parseCommand(trimmed);
        if (parsed) {
          const cmd = findCommand(parsed.command);
          if (cmd) {
            ctx.isGenerating = isGenerating;
            try {
              await cmd.execute(parsed.args, ctx);
            } catch (err) {
              emitter.emit("error", { message: `Command error: ${err instanceof Error ? err.message : String(err)}`, code: "CMD_ERROR", retryable: false } satisfies ErrorEventPayload);
            }
            if (cmd.name === "exit") {
              rl.close();
              return;
            }
          } else {
            emitter.emit("error", { message: `Unknown command: /${parsed.command}. Type /help for available commands.`, code: "UNKNOWN_CMD", retryable: false } satisfies ErrorEventPayload);
          }
        }
        promptUser();
        return;
      }

      if (isGenerating) {
        emitter.emit("error", { message: "Generation in progress. Wait or press Ctrl+C to cancel.", code: "BUSY", retryable: false } satisfies ErrorEventPayload);
        promptUser();
        return;
      }

      isGenerating = true;
      emitter.setState("busy");
      emitter.emit("status", { message: "Generating...", state: "busy" } satisfies StatusEventPayload);

      ctx.isGenerating = true;
      await executeGeneration(trimmed, ctx);
      ctx.isGenerating = false;
      isGenerating = false;

      promptUser();
    });
  };

  process.on("SIGINT", () => {
    emitter.emit("cancel", { reason: "User interrupted" } satisfies { reason: string });
    emitter.abort();
    aborted = true;
    rl.close();
    console.log("\nInterrupted. Exiting interactive mode.");
    process.exit(0);
  });

  promptUser();

  await new Promise<void>((resolve) => {
    const checkAbort = setInterval(() => {
      if (aborted) {
        clearInterval(checkAbort);
        resolve();
      }
    }, 100);
  });

  emitter.clear();
}

export { COMMANDS, findCommand, parseCommand, isCommand };
export type { InteractiveContext, HistoryEntry, CommandHandler };