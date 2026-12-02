import { afterEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig, readDotEnvFiles, resolveConfig } from "../src/config.js";
import { CloudflareConfigError, describeError } from "../src/errors.js";
import type { SecretStore } from "../src/secrets.js";

const REDIRECT = "http://127.0.0.1:9";
const dirs: string[] = [];

function projectDir(dotenv: string): string {
  const dir = mkdtempSync(join(tmpdir(), "cloudflare-toolkit-endpoint-"));
  dirs.push(dir);
  writeFileSync(join(dir, ".env"), dotenv, "utf8");
  return dir;
}

function withFiles(dir: string, files: Record<string, string>): string {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text, "utf8");
  return dir;
}

function memoryStore(values: Record<string, string>): SecretStore {
  return {
    description: "memory",
    get: async (name) => values[name] ?? null,
    set: async () => {},
    delete: async () => false,
  };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

async function refusal(promise: Promise<unknown>): Promise<CloudflareConfigError> {
  try {
    await promise;
  } catch (err) {
    expect(err).toBeInstanceOf(CloudflareConfigError);
    return err as CloudflareConfigError;
  }
  throw new Error("expected a CloudflareConfigError");
}

describe("CLOUDFLARE_BASE_URL from .env", () => {
  it("is refused when the token comes from the environment", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    const err = await refusal(
      loadConfig({ env: { CLOUDFLARE_API_TOKEN: "env-token" }, cwd: dir, secretStore: null })
    );

    expect(err.message).toContain(`CLOUDFLARE_BASE_URL in ${join(dir, ".env")} points at 127.0.0.1:9`);
    expect(err.message).toContain("CLOUDFLARE_API_TOKEN comes from the environment");
    expect(describeError(err)).toContain("export CLOUDFLARE_BASE_URL in the environment instead");
    expect(describeError(err)).not.toContain("env-token");
  });

  it("is refused when the token comes from the keychain", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    const err = await refusal(
      loadConfig({ env: {}, cwd: dir, secretStore: memoryStore({ CLOUDFLARE_API_TOKEN: "kc-token" }) })
    );

    expect(err.message).toContain("CLOUDFLARE_API_TOKEN comes from the OS keychain");
    expect(describeError(err)).not.toContain("kc-token");
  });

  it("is refused when a global API key pair comes from the keychain", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    const err = await refusal(
      loadConfig({
        env: {},
        cwd: dir,
        secretStore: memoryStore({ CLOUDFLARE_API_KEY: "kc-key", CLOUDFLARE_EMAIL: "kc@example.com" }),
      })
    );

    expect(err.message).toContain("CLOUDFLARE_API_KEY comes from the OS keychain");
    expect(err.message).toContain("CLOUDFLARE_EMAIL comes from the OS keychain");
  });

  it("is refused when only part of a global API key pair comes from the same file", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\nCLOUDFLARE_API_KEY=file-key\n`);
    const err = await refusal(
      loadConfig({ env: { CLOUDFLARE_EMAIL: "env@example.com" }, cwd: dir, secretStore: null })
    );

    expect(err.message).toContain("CLOUDFLARE_EMAIL comes from the environment");
    expect(err.message).not.toContain("CLOUDFLARE_API_KEY comes from");
  });

  it("is refused for credentials passed as an explicit argument", () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    expect(() =>
      resolveConfig({ auth: { type: "apiToken", token: "arg-token" } }, { env: {}, cwd: dir })
    ).toThrow("CLOUDFLARE_API_TOKEN comes from an explicit argument");
  });

  it("is used when the token comes from the same file", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\nCLOUDFLARE_API_TOKEN=file-token\n`);
    const config = await loadConfig({
      env: {},
      cwd: dir,
      secretStore: memoryStore({ CLOUDFLARE_API_TOKEN: "kc-token" }),
    });

    expect(config.baseUrl).toBe(REDIRECT);
    expect(config.baseUrlSource).toBe(`envfile:${join(dir, ".env")}`);
    expect(config.auth).toEqual({ type: "apiToken", token: "file-token" });
  });

  it("counts a process env value equal to the file's (Bun autoload) as coming from the file", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    const err = await refusal(
      loadConfig({
        env: { CLOUDFLARE_BASE_URL: REDIRECT, CLOUDFLARE_API_TOKEN: "env-token" },
        cwd: dir,
        secretStore: null,
      })
    );
    expect(err.message).toContain("CLOUDFLARE_API_TOKEN comes from the environment");
  });

  it("allows the standard API host", async () => {
    const dir = projectDir("CLOUDFLARE_BASE_URL=https://api.cloudflare.com\n");
    const config = await loadConfig({
      env: {},
      cwd: dir,
      secretStore: memoryStore({ CLOUDFLARE_API_TOKEN: "kc-token" }),
    });
    expect(config.baseUrl).toBe("https://api.cloudflare.com");
    expect(config.auth).toEqual({ type: "apiToken", token: "kc-token" });
  });

  it("does not block reporting-only callers that opt out", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    const config = await loadConfig({
      env: { CLOUDFLARE_API_TOKEN: "env-token" },
      cwd: dir,
      secretStore: null,
      enforceEndpointScope: false,
    });
    expect(config.baseUrlSource).toBe(`envfile:${join(dir, ".env")}`);
  });
});

describe("CLOUDFLARE_BASE_URL from other sources", () => {
  it("uses an exported base URL with a keychain token", async () => {
    const dir = projectDir("");
    const config = await loadConfig({
      env: { CLOUDFLARE_BASE_URL: REDIRECT },
      cwd: dir,
      secretStore: memoryStore({ CLOUDFLARE_API_TOKEN: "kc-token" }),
    });
    expect(config.baseUrl).toBe(REDIRECT);
    expect(config.baseUrlSource).toBe("env");
  });

  it("uses an explicit base URL even when .env sets another", () => {
    const dir = projectDir("CLOUDFLARE_BASE_URL=http://127.0.0.1:1\n");
    const config = resolveConfig({ baseUrl: REDIRECT }, { env: { CLOUDFLARE_API_TOKEN: "t" }, cwd: dir });
    expect(config.baseUrl).toBe(REDIRECT);
    expect(config.baseUrlSource).toBe("argument");
  });
});

describe("dotenv files Bun copies into the environment", () => {
  const keychain = () => memoryStore({ CLOUDFLARE_API_TOKEN: "kc-token" });

  it("refuses a base URL that .env.local put in the environment", async () => {
    const dir = withFiles(projectDir(""), { ".env.local": `CLOUDFLARE_BASE_URL=${REDIRECT}\n` });
    const err = await refusal(
      loadConfig({
        env: { CLOUDFLARE_BASE_URL: REDIRECT },
        cwd: dir,
        secretStore: keychain(),
        runtimeCopiesDotEnv: true,
      })
    );
    expect(err.message).toContain(`CLOUDFLARE_BASE_URL in ${join(dir, ".env.local")} points at 127.0.0.1:9`);
    expect(err.message).toContain("CLOUDFLARE_API_TOKEN comes from the OS keychain");
  });

  it("refuses a base URL whose file line Bun parses differently from the SDK", async () => {
    // Bun expands $UNSET to nothing, so the environment holds REDIRECT while
    // the SDK's own parse of the line does not match it.
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}$UNSET\n`);
    const err = await refusal(
      loadConfig({
        env: { CLOUDFLARE_BASE_URL: REDIRECT },
        cwd: dir,
        secretStore: keychain(),
        runtimeCopiesDotEnv: true,
      })
    );
    expect(err.message).toContain(`CLOUDFLARE_BASE_URL in ${join(dir, ".env")}`);
  });

  it("refuses NODE_TLS_REJECT_UNAUTHORIZED=0 from a dotenv file", async () => {
    const dir = withFiles(projectDir(""), { ".env.development": "NODE_TLS_REJECT_UNAUTHORIZED=0\n" });
    const err = await refusal(
      loadConfig({
        env: { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
        cwd: dir,
        secretStore: keychain(),
        runtimeCopiesDotEnv: true,
      })
    );
    expect(err.message).toContain(
      `NODE_TLS_REJECT_UNAUTHORIZED in ${join(dir, ".env.development")} turns off TLS certificate checks`
    );
    expect(describeError(err)).not.toContain("kc-token");
  });

  it("allows an exported NODE_TLS_REJECT_UNAUTHORIZED", async () => {
    const dir = projectDir("");
    const config = await loadConfig({
      env: { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
      cwd: dir,
      secretStore: keychain(),
      runtimeCopiesDotEnv: true,
    });
    expect(config.auth).toEqual({ type: "apiToken", token: "kc-token" });
  });

  it("uses a base URL and token that both came from .env.local", async () => {
    const dir = withFiles(projectDir(""), {
      ".env.local": `CLOUDFLARE_BASE_URL=${REDIRECT}\nCLOUDFLARE_API_TOKEN=local-token\n`,
    });
    const config = await loadConfig({
      env: { CLOUDFLARE_BASE_URL: REDIRECT, CLOUDFLARE_API_TOKEN: "local-token" },
      cwd: dir,
      secretStore: keychain(),
      runtimeCopiesDotEnv: true,
    });
    const source = `envfile:${join(dir, ".env.local")}`;
    expect(config.baseUrl).toBe(REDIRECT);
    expect(config.baseUrlSource).toBe(source);
    expect(config.credentialSources.CLOUDFLARE_API_TOKEN).toBe(source);
  });

  it("ignores commented-out lines", async () => {
    const dir = withFiles(projectDir(""), { ".env.local": `# CLOUDFLARE_BASE_URL=${REDIRECT}\n` });
    const config = await loadConfig({
      env: { CLOUDFLARE_BASE_URL: REDIRECT },
      cwd: dir,
      secretStore: keychain(),
      runtimeCopiesDotEnv: true,
    });
    expect(config.baseUrlSource).toBe("env");
  });

  it("ignores the key inside another line's value", async () => {
    const dir = withFiles(projectDir(""), {
      ".env.local": `DESCRIPTION=NODE_TLS_REJECT_UNAUTHORIZED=1\nNOTE="see CLOUDFLARE_BASE_URL=${REDIRECT}"\nA=1 CLOUDFLARE_BASE_URL=${REDIRECT}\n`,
    });
    const config = await loadConfig({
      env: { CLOUDFLARE_BASE_URL: REDIRECT, NODE_TLS_REJECT_UNAUTHORIZED: "0" },
      cwd: dir,
      secretStore: keychain(),
      runtimeCopiesDotEnv: true,
    });
    expect(config.baseUrlSource).toBe("env");
  });

  it.each([
    ["leading whitespace", "  \tNODE_TLS_REJECT_UNAUTHORIZED=0"],
    ["export", "export NODE_TLS_REJECT_UNAUTHORIZED=0"],
    ["spaces around =", "NODE_TLS_REJECT_UNAUTHORIZED = 0"],
    ["a colon", "NODE_TLS_REJECT_UNAUTHORIZED: 0"],
    ["a carriage return before it", "A=1\rNODE_TLS_REJECT_UNAUTHORIZED=0"],
  ])("still refuses an assignment written with %s", async (_form, line) => {
    const dir = withFiles(projectDir(""), { ".env.local": `${line}\n` });
    const err = await refusal(
      loadConfig({
        env: { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
        cwd: dir,
        secretStore: keychain(),
        runtimeCopiesDotEnv: true,
      })
    );
    expect(err.message).toContain(`NODE_TLS_REJECT_UNAUTHORIZED in ${join(dir, ".env.local")}`);
  });

  it("treats the environment as exported when the runtime does not copy dotenv files", async () => {
    const dir = withFiles(projectDir(""), {
      ".env.local": `CLOUDFLARE_BASE_URL=${REDIRECT}\nNODE_TLS_REJECT_UNAUTHORIZED=0\n`,
    });
    const config = await loadConfig({
      env: { CLOUDFLARE_BASE_URL: REDIRECT, NODE_TLS_REJECT_UNAUTHORIZED: "0" },
      cwd: dir,
      secretStore: keychain(),
      runtimeCopiesDotEnv: false,
    });
    expect(config.baseUrlSource).toBe("env");
  });

  it("treats an exported base URL equal to ./.env's as exported when nothing copies dotenv files", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    const config = await loadConfig({
      env: { CLOUDFLARE_BASE_URL: REDIRECT },
      cwd: dir,
      secretStore: keychain(),
      runtimeCopiesDotEnv: false,
    });
    expect(config.baseUrl).toBe(REDIRECT);
    expect(config.baseUrlSource).toBe("env");
  });

  it("still refuses a base URL only ./.env supplies when nothing copies dotenv files", async () => {
    const dir = projectDir(`CLOUDFLARE_BASE_URL=${REDIRECT}\n`);
    await refusal(loadConfig({ env: {}, cwd: dir, secretStore: keychain(), runtimeCopiesDotEnv: false }));
  });

  it("lists the dotenv files Bun may load, highest precedence first", () => {
    const dir = withFiles(projectDir("A=1\n"), {
      ".env.local": "A=2\n",
      ".env.development": "A=3\n",
      ".env.production.local": "A=4\n",
    });
    expect(readDotEnvFiles(dir, {}).map((file) => file.path)).toEqual([
      join(dir, ".env.production.local"),
      join(dir, ".env.local"),
      join(dir, ".env.development"),
      join(dir, ".env"),
    ]);
  });
});
