import fs from "fs";
import path from "path";
import { createRequire } from "module";
import type { SvgweaverConfig, GenerationMode } from "./types.js";

const CONFIG_FILE_NAME = "svgweaver.config.js";

function findConfigFile(startDir: string): string | null {
  let current = path.resolve(startDir);
  const root = path.parse(current).root;
  const seen = new Set<string>();
  while (current !== root && !seen.has(current)) {
    seen.add(current);
    const configPath = path.join(current, CONFIG_FILE_NAME);
    if (fs.existsSync(configPath)) return configPath;
    current = path.dirname(current);
  }
  return null;
}

const VALID_MODES: Set<string> = new Set<GenerationMode>(["icon", "creative", "auto"]);

function sanitizeConfig(raw: Record<string, unknown>): SvgweaverConfig {
  const config: SvgweaverConfig = {};

  if (typeof raw.model === "string" && raw.model.trim()) {
    config.model = raw.model.trim();
  }

  if (typeof raw.maxTokens === "number" && Number.isInteger(raw.maxTokens) && raw.maxTokens > 0) {
    config.maxTokens = raw.maxTokens;
  }

  if (typeof raw.mode === "string" && VALID_MODES.has(raw.mode)) {
    config.mode = raw.mode as GenerationMode;
  }

  if (typeof raw.output === "string" && raw.output.trim()) {
    config.output = raw.output.trim();
  }

  return config;
}

export function loadConfig(startDir: string): SvgweaverConfig {
  const configPath = findConfigFile(startDir);
  if (!configPath) return {};

  const req = createRequire(configPath);
  try {
    const raw = req(configPath) as Record<string, unknown>;
    return sanitizeConfig(raw);
  } catch {
    process.stderr.write(`Warning: Failed to load ${configPath}\n`);
    return {};
  }
}
