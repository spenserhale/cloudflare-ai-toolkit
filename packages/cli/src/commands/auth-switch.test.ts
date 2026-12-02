import { run } from "@stricli/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../app.js";

// These run the real `auth` commands in-process under Node, where
// `Bun.secrets` does not exist. If the CLOUDFLARE_KEYCHAIN switch stopped
// working, the commands would reach `bunSecretStore()` and fail with "not
// available in this runtime" instead of touching a real keychain.

afterEach(() => {
  vi.restoreAllMocks();
});

async function runAuth(args: readonly string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const exits: number[] = [];
  vi.spyOn(console, "log").mockImplementation((message: unknown) => {
    out.push(String(message));
  });
  vi.spyOn(console, "error").mockImplementation((message: unknown) => {
    err.push(String(message));
  });
  vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
    exits.push(code ?? 0);
  }) as never);
  await run(app, ["auth", ...args], { process });
  return { stdout: out.join("\n"), stderr: err.join("\n"), exits };
}

describe("auth commands with CLOUDFLARE_KEYCHAIN=0", () => {
  it("runs under Node with the switch set, so no keychain is reachable", () => {
    expect((globalThis as { Bun?: unknown }).Bun).toBeUndefined();
    expect(process.env.CLOUDFLARE_KEYCHAIN).toBe("0");
  });

  it("auth list reports the keychain as disabled without reading it", async () => {
    const result = await runAuth(["list", "--json"]);
    expect(result.exits).toEqual([]);
    const parsed = JSON.parse(result.stdout) as {
      keychain_status: string;
      credentials: Array<{ keychain: string }>;
    };
    expect(parsed.keychain_status).toBe("disabled");
    expect(parsed.credentials.every((row) => row.keychain === "unknown")).toBe(true);
  });

  it("auth delete exits 3 because the keychain is off", async () => {
    const result = await runAuth(["delete", "api-token", "--yes"]);
    expect(result.exits).toEqual([3]);
    expect(result.stderr).toContain("turned off by CLOUDFLARE_KEYCHAIN");
  });
});
