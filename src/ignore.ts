import fs from "fs";
import path from "path";
import ignore from "ignore";

const BUILTIN_IGNORES = [
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".nuxt",
  "out",
  "coverage",
  ".cache",
  ".turbo",
  ".svelte-kit",
  "*.min.js",
  "*.min.css",
  "*.map",
  "*.lock",
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "*.log",
  ".DS_Store",
  "Thumbs.db",
  "*.png",
  "*.jpg",
  "*.jpeg",
  "*.gif",
  "*.webp",
  "*.ico",
  "*.woff",
  "*.woff2",
  "*.ttf",
  "*.eot",
  "*.mp4",
  "*.mp3",
  "*.pdf",
  "*.zip",
  "*.tar",
  "*.gz",
];

export async function loadIgnoreRules(projectDir: string): Promise<ReturnType<typeof ignore>> {
  const ig = ignore();
  ig.add(BUILTIN_IGNORES);

  const ignoreFile = path.join(projectDir, ".svgweaverignore");
  try {
    const content = await fs.promises.readFile(ignoreFile, "utf-8");
    ig.add(content);
  } catch {
    // file doesn't exist or isn't readable — that's fine
  }

  return ig;
}
