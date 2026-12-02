import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// A standalone binary must not load a bunfig.toml (its preload runs code) or
// Bun's dotenv files from the folder it runs in. Bun accepts a misspelled
// flag silently, so check the exact spelling on every compile command.

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const REQUIRED_FLAGS = ["--no-compile-autoload-bunfig", "--no-compile-autoload-dotenv"];

/** `bun build ... --compile` commands in a shell snippet, with line continuations joined. */
function compileCommands(text: string): string[] {
  return text
    .replace(/\\\r?\n\s*/gu, " ")
    .split(/\r?\n|&&|;/u)
    .map((line) => line.trim())
    .filter((line) => /\bbun\s+build\b/u.test(line) && /\s--compile(\s|$)/u.test(line));
}

function sources(): Array<{ file: string; text: string }> {
  const workflows = join(REPO_ROOT, ".github/workflows");
  const files = readdirSync(workflows)
    .filter((name) => /\.ya?ml$/u.test(name))
    .map((name) => join(workflows, name));
  const manifests = [
    join(REPO_ROOT, "package.json"),
    ...readdirSync(join(REPO_ROOT, "packages")).map((name) => join(REPO_ROOT, "packages", name, "package.json")),
  ];
  const scripts = manifests.flatMap((file) => {
    let parsed: { scripts?: Record<string, string> };
    try {
      parsed = JSON.parse(readFileSync(file, "utf8")) as { scripts?: Record<string, string> };
    } catch {
      return [];
    }
    return [{ file, text: Object.values(parsed.scripts ?? {}).join("\n") }];
  });
  return [...files.map((file) => ({ file, text: readFileSync(file, "utf8") })), ...scripts];
}

describe("standalone binary compile flags", () => {
  const commands = sources().flatMap(({ file, text }) =>
    compileCommands(text).map((command) => ({ file, command }))
  );

  it("finds the compile commands in binaries.yml and build:binary", () => {
    const files = commands.map(({ file }) => file);
    expect(files).toContain(join(REPO_ROOT, ".github/workflows/binaries.yml"));
    expect(files).toContain(join(REPO_ROOT, "packages/cli/package.json"));
  });

  it.each(REQUIRED_FLAGS)("passes %s on every compile command", (flag) => {
    const missing = commands.filter(({ command }) => !command.split(/\s+/u).includes(flag));
    expect(missing).toEqual([]);
  });
});
