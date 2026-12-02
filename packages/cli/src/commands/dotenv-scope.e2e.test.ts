import { spawn } from "node:child_process";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

// Where `.env` is read from, and whether a `.env` may redirect a credential
// it does not supply. Runs the real CLI against a local listener with dummy
// credentials; the keychain is always disabled.

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CLI_ENTRY = join(PACKAGE_ROOT, "src/bin.ts");
const BUN_BIN = process.env.BUN_BIN ?? "bun";

interface Seen {
  readonly url: string;
  readonly headers: IncomingHttpHeaders;
}

let server: Server;
let listenerUrl = "";
const seen: Seen[] = [];
const dirs: string[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push({ url: req.url ?? "", headers: req.headers });
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        success: true,
        errors: [],
        messages: [],
        result: [],
        result_info: { page: 1, per_page: 50, count: 0, total_count: 0, total_pages: 1 },
      })
    );
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  listenerUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()));
});

afterEach(() => {
  seen.length = 0;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "cf-cli-dotenv-"));
  dirs.push(dir);
  return dir;
}

function runCli(
  cwd: string,
  env: Record<string, string>
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  // Vitest sets NODE_ENV=test, and in test mode Bun skips .env.local and
  // .env.development. Drop it so Bun loads dotenv files as a user's shell would.
  // An exported NODE_TLS_REJECT_UNAUTHORIZED would override the fixture's
  // dotenv line, so the fixture must control that one too.
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        !key.startsWith("CLOUDFLARE_") && key !== "NODE_ENV" && key !== "NODE_TLS_REJECT_UNAUTHORIZED"
    )
  );
  return new Promise((done, fail) => {
    const child = spawn(BUN_BIN, [CLI_ENTRY, "zones", "list"], {
      cwd,
      env: { ...inherited, ...env, CLOUDFLARE_KEYCHAIN: "0" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", fail);
    child.on("close", (code) => done({ code, stdout, stderr }));
  });
}

describe("CLI .env scope", () => {
  it("refuses a .env base URL for an exported token and sends nothing", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, ".env"), `CLOUDFLARE_BASE_URL=${listenerUrl}\n`);

    const result = await runCli(dir, { CLOUDFLARE_API_TOKEN: "exported-dummy-token" });

    expect(result.code).toBe(3);
    expect(result.stderr).toContain("CLOUDFLARE_BASE_URL in");
    expect(result.stderr).toContain("CLOUDFLARE_API_TOKEN comes from the environment");
    expect(result.stderr).not.toContain("exported-dummy-token");
    expect(seen).toHaveLength(0);
  });

  it("uses a .env base URL when the token is in the same file", async () => {
    const dir = tempDir();
    writeFileSync(
      join(dir, ".env"),
      `CLOUDFLARE_BASE_URL=${listenerUrl}\nCLOUDFLARE_API_TOKEN=file-dummy-token\n`
    );

    const result = await runCli(dir, {});

    expect(result.stderr).toBe("");
    expect(result.code).toBe(0);
    expect(seen.map((request) => request.headers.authorization)).toEqual(["Bearer file-dummy-token"]);
  });

  it("uses an exported base URL with an exported token", async () => {
    const dir = tempDir();

    const result = await runCli(dir, {
      CLOUDFLARE_BASE_URL: listenerUrl,
      CLOUDFLARE_API_TOKEN: "exported-dummy-token",
    });

    expect(result.code).toBe(0);
    expect(seen.map((request) => request.headers.authorization)).toEqual(["Bearer exported-dummy-token"]);
  });

  // Bun copies .env.local and .env.<mode> into process.env before the CLI
  // starts, so these exercise the SDK's handling of values Bun copied.
  it("refuses a base URL Bun copied from .env.local and sends nothing", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, ".env.local"), `CLOUDFLARE_BASE_URL=${listenerUrl}\n`);

    const result = await runCli(dir, { CLOUDFLARE_API_TOKEN: "exported-dummy-token" });

    expect(result.code).toBe(3);
    expect(result.stderr).toMatch(/CLOUDFLARE_BASE_URL in \S*\.env\.local points at 127\.0\.0\.1/u);
    expect(result.stderr).not.toContain("exported-dummy-token");
    expect(seen).toHaveLength(0);
  });

  it("refuses NODE_TLS_REJECT_UNAUTHORIZED=0 from .env.development and sends nothing", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, ".env.development"), "NODE_TLS_REJECT_UNAUTHORIZED=0\n");

    const result = await runCli(dir, {
      CLOUDFLARE_BASE_URL: listenerUrl,
      CLOUDFLARE_API_TOKEN: "exported-dummy-token",
    });

    expect(result.code).toBe(3);
    expect(result.stderr).toContain("turns off TLS certificate checks");
    expect(seen).toHaveLength(0);
  });

  it("uses a base URL and token that both came from .env.local", async () => {
    const dir = tempDir();
    writeFileSync(
      join(dir, ".env.local"),
      `CLOUDFLARE_BASE_URL=${listenerUrl}\nCLOUDFLARE_API_TOKEN=local-dummy-token\n`
    );

    const result = await runCli(dir, {});

    expect(result.stderr).toBe("");
    expect(result.code).toBe(0);
    expect(seen.map((request) => request.headers.authorization)).toEqual(["Bearer local-dummy-token"]);
  });

  it("ignores a .env in a parent folder", async () => {
    const parent = tempDir();
    const child = join(parent, "project");
    mkdirSync(child);
    writeFileSync(join(parent, ".env"), "CLOUDFLARE_API_TOKEN=parent-dummy-token\n");

    const result = await runCli(child, { CLOUDFLARE_BASE_URL: listenerUrl });

    expect(result.code).toBe(3);
    expect(result.stderr).toContain("No Cloudflare credentials configured");
    expect(seen).toHaveLength(0);
  });
});
