import fs from "fs";
import path from "path";
import ignore from "ignore";
import { loadIgnoreRules } from "./ignore.js";

const RELEVANT_EXTENSIONS = new Set([
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".styl",
  ".json",
  ".jsonc",
  ".toml",
  ".yaml",
  ".yml",
  ".svg",
  ".md",
  ".mdx",
  ".txt",
  ".env.example",
  ".js",
  ".ts",
  ".jsx",
  ".tsx",
  ".vue",
  ".svelte",
  ".html",
  ".htm",
  ".xml",
]);

const PRIORITY_FILES = [
  "README.md",
  "package.json",
  "tailwind.config.js",
  "tailwind.config.ts",
  "tailwind.config.cjs",
  "theme.json",
  "tokens.json",
  "design-tokens.json",
  "colors.json",
  "variables.css",
  "tokens.css",
  "_variables.scss",
  "_colors.scss",
  "brand.css",
  "style.css",
  "styles.css",
  "index.css",
  "global.css",
  "app.css",
];

const MAX_SUMMARY_HEAD_CHARS = 2000;
const MAX_SUMMARY_TAIL_CHARS = 800;

export interface ScanOptions {
  maxFiles?: number;
  maxDepth?: number;
  progressEvery?: number;
  logger?: (message: string) => void;
}

interface ScanStats {
  dirsVisited: number;
  filesSeen: number;
  filesIncluded: number;
  filesTruncatedByBudget: number;
  filesSummarized: number;
  filesSkippedByDepth: number;
  filesSkippedBySize: number;
}

interface ContextBuilder {
  context: string;
  charsUsed: number;
  budgetReached: boolean;
}

export async function scanProject(projectDir: string, maxChars: number, options: ScanOptions = {}): Promise<string> {
  const ig = await loadIgnoreRules(projectDir);
  const logger = options.logger ?? (() => {});
  const maxFiles = options.maxFiles ?? 250;
  const maxDepth = options.maxDepth ?? 8;
  const progressEvery = options.progressEvery ?? 100;

  const seen = new Set<string>();
  // Track real (resolved) directory paths to detect and break symlink cycles
  const visitedDirs = new Set<string>();
  const builder: ContextBuilder = { context: "", charsUsed: 0, budgetReached: false };
  const stats: ScanStats = {
    dirsVisited: 0,
    filesSeen: 0,
    filesIncluded: 0,
    filesTruncatedByBudget: 0,
    filesSummarized: 0,
    filesSkippedByDepth: 0,
    filesSkippedBySize: 0,
  };

  // Seed the visited-dirs set with the resolved project root to break any top-level symlink cycles
  try {
    visitedDirs.add(await fs.promises.realpath(projectDir));
  } catch {
    visitedDirs.add(projectDir);
  }

  logger(`[scan] Starting context scan in ${projectDir}`);
  logger(`[scan] Limits: maxChars=${maxChars}, maxFiles=${maxFiles}, maxDepth=${maxDepth}`);

  for (const name of PRIORITY_FILES) {
    if (builder.budgetReached || stats.filesIncluded >= maxFiles) break;

    const full = path.join(projectDir, name);
    const rel = path.relative(projectDir, full);
    if (seen.has(rel) || isIgnored(ig, rel)) continue;

    try {
      const stat = await fs.promises.stat(full);
      if (!stat.isFile()) continue;
      seen.add(rel);
      await includeFile(full, rel, stat.size, builder, stats, logger, maxChars);
    } catch {
      // ignore missing priority files
    }
  }

  const stack: Array<{ dir: string; depth: number }> = [{ dir: projectDir, depth: 0 }];

  while (stack.length > 0) {
    if (builder.budgetReached || stats.filesIncluded >= maxFiles) break;

    const current = stack.pop();
    if (!current) break;

    const relDir = path.relative(projectDir, current.dir);
    if (relDir && isIgnored(ig, relDir)) continue;

    stats.dirsVisited += 1;

    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (builder.budgetReached || stats.filesIncluded >= maxFiles) break;

      const full = path.join(current.dir, entry.name);
      const rel = path.relative(projectDir, full);
      if (isIgnored(ig, rel)) continue;

      if (entry.isDirectory()) {
        if (current.depth + 1 > maxDepth) {
          stats.filesSkippedByDepth += 1;
          continue;
        }
        // Resolve the real path to catch symlink cycles before pushing onto the stack
        let realFull: string;
        try {
          realFull = await fs.promises.realpath(full);
        } catch {
          continue;
        }
        if (visitedDirs.has(realFull)) continue;
        visitedDirs.add(realFull);
        stack.push({ dir: full, depth: current.depth + 1 });
        continue;
      }

      if (!entry.isFile()) continue;
      if (seen.has(rel)) continue;

      stats.filesSeen += 1;
      seen.add(rel);

      const ext = path.extname(entry.name).toLowerCase();
      const isRelevant = RELEVANT_EXTENSIONS.has(ext) || RELEVANT_EXTENSIONS.has(entry.name);
      if (!isRelevant) continue;

      let size = 0;
      try {
        size = (await fs.promises.stat(full)).size;
      } catch {
        continue;
      }

      await includeFile(full, rel, size, builder, stats, logger, maxChars);

      if (stats.filesSeen % progressEvery === 0) {
        logger(
          `[scan] Progress: dirs=${stats.dirsVisited}, seen=${stats.filesSeen}, included=${stats.filesIncluded}, chars=${builder.charsUsed}/${maxChars}`
        );
      }
    }
  }

  logger(
    `[scan] Done: dirs=${stats.dirsVisited}, seen=${stats.filesSeen}, included=${stats.filesIncluded}, truncated=${stats.filesTruncatedByBudget}, summarized=${stats.filesSummarized}, depth-skipped=${stats.filesSkippedByDepth}, chars=${builder.charsUsed}/${maxChars}`
  );

  if (stats.filesIncluded >= maxFiles) {
    logger(`[scan] Stopped after reaching maxFiles=${maxFiles}`);
  }
  if (builder.budgetReached) {
    logger(`[scan] Stopped after reaching maxChars budget`);
  }

  return builder.context;
}

function isIgnored(ig: ReturnType<typeof ignore>, relPath: string): boolean {
  return ig.ignores(relPath) || ig.ignores(`${relPath}/`);
}

async function includeFile(
  fullPath: string,
  relPath: string,
  size: number,
  builder: ContextBuilder,
  stats: ScanStats,
  logger: (message: string) => void,
  maxChars: number
): Promise<void> {
  if (builder.charsUsed >= maxChars) {
    builder.budgetReached = true;
    return;
  }
  const content = await readWithSummary(fullPath, relPath, size, stats, logger);
  if (content === null || !content.trim()) return;

  const block = `--- ${relPath} ---\n${content.trim()}\n`;

  if (builder.charsUsed + block.length > maxChars) {
    const remaining = maxChars - builder.charsUsed;
    if (remaining > 200) {
      if (builder.context) builder.context += "\n";
      builder.context += `${block.slice(0, remaining)}\n[...truncated due to global context budget]`;
      builder.charsUsed = maxChars;
      stats.filesIncluded += 1;
      stats.filesTruncatedByBudget += 1;
      logger(`[scan] Truncated file to fit budget: ${relPath}`);
    }
    builder.budgetReached = true;
    return;
  }

  if (builder.context) builder.context += "\n";
  builder.context += block;
  builder.charsUsed += block.length;
  stats.filesIncluded += 1;
}

async function readWithSummary(
  fullPath: string,
  relPath: string,
  size: number,
  stats: ScanStats,
  logger: (message: string) => void
): Promise<string | null> {
  const perFileLimit = 100 * 1024;

  try {
    if (size <= perFileLimit) {
      return await fs.promises.readFile(fullPath, "utf-8");
    }

    stats.filesSummarized += 1;
    stats.filesSkippedBySize += 1;
    logger(`[scan] Summarizing large file (${Math.round(size / 1024)}KB): ${relPath}`);

    const handle = await fs.promises.open(fullPath, "r");
    try {
      const headBuffer = Buffer.alloc(Math.min(MAX_SUMMARY_HEAD_CHARS, size));
      const headRead = await handle.read(headBuffer, 0, headBuffer.length, 0);
      const head = headBuffer.subarray(0, headRead.bytesRead).toString("utf-8");

      let tail = "";
      if (size > MAX_SUMMARY_HEAD_CHARS + 500) {
        const tailLen = Math.min(MAX_SUMMARY_TAIL_CHARS, size - headRead.bytesRead);
        const tailBuffer = Buffer.alloc(tailLen);
        const tailRead = await handle.read(tailBuffer, 0, tailLen, Math.max(size - tailLen, 0));
        tail = tailBuffer.subarray(0, tailRead.bytesRead).toString("utf-8");
      }

      return [
        `[svgweaver summary]`,
        `file: ${relPath}`,
        `size_bytes: ${size}`,
        `summary_type: large_file_head_tail_excerpt`,
        `head_excerpt:`,
        head.trim(),
        tail ? `tail_excerpt:\n${tail.trim()}` : "",
        `[end summary]`,
      ]
        .filter(Boolean)
        .join("\n");
    } finally {
      await handle.close();
    }
  } catch {
    return null;
  }
}
