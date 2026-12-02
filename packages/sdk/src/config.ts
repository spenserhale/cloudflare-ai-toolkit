import type { CloudflareAuth, CloudflareConfig } from "./types.js";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { CloudflareConfigError } from "./errors.js";
import {
  bunSecretStore,
  CREDENTIAL_KEYS,
  isKeychainDisabled,
  KEYCHAIN_SWITCH_ENV,
  readKeychainValues,
  type KeychainState,
  type SecretStore,
} from "./secrets.js";

export type Env = Record<string, string | undefined>;

export interface DotEnvFile {
  /** Absolute path of the working folder's .env, or null when there is none. */
  readonly path: string | null;
  readonly values: Record<string, string>;
}

const DOTENV_CACHE = new Map<string, DotEnvFile>();

const DEFAULT_BASE_URL = "https://api.cloudflare.com";

function parseDotEnv(source: string): Record<string, string> {
  const entries: Record<string, string> = {};

  for (const rawLine of source.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) continue;

    const normalized = line.startsWith("export ")
      ? line.slice("export ".length).trimStart()
      : line;
    const equalsIndex = normalized.indexOf("=");
    if (equalsIndex <= 0) continue;

    const key = normalized.slice(0, equalsIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(key)) continue;

    let value = normalized.slice(equalsIndex + 1).trim();
    const isDoubleQuoted = value.startsWith("\"") && value.endsWith("\"");
    const isSingleQuoted = value.startsWith("'") && value.endsWith("'");

    if (isDoubleQuoted || isSingleQuoted) {
      value = value.slice(1, -1);
    } else {
      const inlineCommentStart = value.indexOf(" #");
      if (inlineCommentStart >= 0) {
        value = value.slice(0, inlineCommentStart).trimEnd();
      }
    }

    entries[key] = value;
  }

  return entries;
}

/**
 * `.env` in `cwd` (the working folder), parsed. Parent folders are not
 * searched: a `.env` further up the tree is not read. Cached per directory for
 * the life of the process. The values are returned, never copied into
 * `process.env`.
 */
export function readDotEnv(cwd: string = process.cwd()): DotEnvFile {
  return loadDotEnv(resolve(cwd));
}

function loadDotEnv(cwd: string): DotEnvFile {
  const cached = DOTENV_CACHE.get(cwd);
  if (cached) return cached;

  const envPath = join(cwd, ".env");
  const found: DotEnvFile = existsSync(envPath)
    ? { path: envPath, values: parseDotEnv(readFileSync(envPath, "utf8")) }
    : { path: null, values: {} };
  DOTENV_CACHE.set(cwd, found);
  return found;
}

/** Configuration plus where each credential came from. Safe to pass to `CloudflareClient`. */
export interface ResolvedConfig extends CloudflareConfig {
  /**
   * Winning source per credential key: `env`, `envfile:<path>`, `keychain`,
   * or `missing`. Never contains values.
   */
  credentialSources: Record<string, string>;
  /** Whether the OS keychain was consulted for credentials. */
  keychain: KeychainState;
  /** The working folder's .env file, if there is one. */
  envFile: string | null;
  /**
   * Where `baseUrl` came from: `argument`, `env`, `envfile:<path>`, or
   * `default`.
   */
  baseUrlSource: string;
}

export interface ResolveConfigOptions {
  /** Defaults to `process.env`. */
  env?: Env;
  /** Directory to search upward from for `.env`. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Credentials already read from the OS keychain; see `loadConfig()`. */
  keychainValues?: Record<string, string>;
  /** Keychain lookup status to report; defaults to disabled. */
  keychain?: KeychainState;
  /**
   * Refuse a `CLOUDFLARE_BASE_URL` from `.env` unless every credential comes
   * from that same file (default true). Turn it off only for code that
   * reports configuration and never sends a request, such as `auth list`.
   */
  enforceEndpointScope?: boolean;
}

export interface LoadConfigOptions extends Omit<ResolveConfigOptions, "keychainValues" | "keychain"> {
  overrides?: Partial<CloudflareConfig>;
  /** Store to read credentials from. Defaults to the OS keychain; pass null to skip it. */
  secretStore?: SecretStore | null;
}

interface Picked {
  readonly value: string;
  readonly source: string;
}

/** Lower is stronger: process env beats .env, which beats the keychain. */
function sourceRank(source: string): number {
  if (source === "env") return 0;
  if (source.startsWith("envfile:")) return 1;
  if (source === "keychain") return 2;
  return 3;
}

function makePicker(env: Env, dotenv: DotEnvFile, keychainValues: Record<string, string>) {
  return (key: string, aliases: readonly string[] = []): Picked | undefined => {
    const names = [key, ...aliases];
    for (const name of names) {
      const direct = env[name];
      if (direct && direct.length > 0) {
        // Bun copies ./.env into process.env at startup. A value identical to
        // the working folder's .env came from that file, so label it as such.
        const source =
          dotenv.path && dotenv.values[name] === direct ? `envfile:${dotenv.path}` : "env";
        return { value: direct, source };
      }
    }
    for (const name of names) {
      const fromFile = dotenv.values[name];
      if (fromFile && fromFile.length > 0) {
        return { value: fromFile, source: `envfile:${dotenv.path ?? "unknown"}` };
      }
    }
    const fromKeychain = keychainValues[key];
    if (fromKeychain) return { value: fromKeychain, source: "keychain" };
    return undefined;
  };
}

const EMAIL_ALIASES = ["CLOUDFLARE_API_EMAIL"] as const;

/**
 * Resolve configuration from the process environment, the working folder's `.env`,
 * and keychain values the caller already read. Synchronous; use
 * `loadConfig()` to include the OS keychain.
 *
 * Precedence per credential: process env > ./.env > keychain.
 * A `CLOUDFLARE_BASE_URL` from `.env` is refused with a `CloudflareConfigError`
 * unless every credential also comes from that file (see `enforceEndpointScope`).
 * When both an API token and a global API key resolve, the one from the
 * stronger source wins, and the token wins a tie.
 */
export function resolveConfig(
  overrides: Partial<CloudflareConfig> = {},
  options: ResolveConfigOptions = {}
): ResolvedConfig {
  const env = options.env ?? process.env;
  const dotenv = loadDotEnv(resolve(options.cwd ?? process.cwd()));
  const pick = makePicker(env, dotenv, options.keychainValues ?? {});
  const pickPlain = makePicker(env, dotenv, {});

  const token = pick("CLOUDFLARE_API_TOKEN");
  const apiKey = pick("CLOUDFLARE_API_KEY");
  const email = pick("CLOUDFLARE_EMAIL", EMAIL_ALIASES);

  const credentialSources: Record<string, string> = {
    CLOUDFLARE_API_TOKEN: token?.source ?? "missing",
    CLOUDFLARE_API_KEY: apiKey?.source ?? "missing",
    CLOUDFLARE_EMAIL: email?.source ?? "missing",
  };

  const resolvedAuth: CloudflareAuth =
    overrides.auth ??
    (() => {
      if (token && (!apiKey || sourceRank(token.source) <= sourceRank(apiKey.source))) {
        return { type: "apiToken", token: token.value };
      }
      if (apiKey) {
        return { type: "globalApiKey", apiKey: apiKey.value, email: email?.value ?? "" };
      }
      return { type: "apiToken", token: "" };
    })();

  const pickedBaseUrl = overrides.baseUrl ? undefined : pickPlain("CLOUDFLARE_BASE_URL");
  const baseUrl = overrides.baseUrl ?? pickedBaseUrl?.value ?? DEFAULT_BASE_URL;
  const baseUrlSource = overrides.baseUrl ? "argument" : (pickedBaseUrl?.source ?? "default");

  if (options.enforceEndpointScope !== false) {
    assertEndpointScope({
      baseUrl,
      baseUrlSource,
      carried: carriedCredentials(resolvedAuth, overrides.auth !== undefined, { token, apiKey, email }),
    });
  }

  return {
    auth: resolvedAuth,
    baseUrl,
    accountId: overrides.accountId ?? pickPlain("CLOUDFLARE_ACCOUNT_ID")?.value,
    zoneId: overrides.zoneId ?? pickPlain("CLOUDFLARE_ZONE_ID")?.value,
    credentialSources,
    keychain: options.keychain ?? { status: "disabled" },
    envFile: dotenv.path,
    baseUrlSource,
  };
}


interface CarriedCredential {
  readonly key: string;
  readonly source: string;
}

/** The credentials a request built from `auth` would send, with where each came from. */
function carriedCredentials(
  auth: CloudflareAuth,
  fromArgument: boolean,
  picked: { token?: Picked; apiKey?: Picked; email?: Picked }
): CarriedCredential[] {
  const entry = (key: string, found: Picked | undefined): CarriedCredential[] =>
    fromArgument ? [{ key, source: "argument" }] : found ? [{ key, source: found.source }] : [];
  if (auth.type === "apiToken") {
    return auth.token ? entry("CLOUDFLARE_API_TOKEN", picked.token) : [];
  }
  return [
    ...(auth.apiKey ? entry("CLOUDFLARE_API_KEY", picked.apiKey) : []),
    ...(auth.email ? entry("CLOUDFLARE_EMAIL", picked.email) : []),
  ];
}

/** True when `url` is the standard API host, which needs no protection. */
function isDefaultBaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.origin === DEFAULT_BASE_URL && (parsed.pathname === "/" || parsed.pathname === "");
  } catch {
    return false;
  }
}

function describeHost(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}

function describeSource(source: string): string {
  if (source === "keychain") return "the OS keychain";
  if (source === "env") return "the environment";
  if (source === "argument") return "an explicit argument";
  if (source.startsWith("envfile:")) return source.slice("envfile:".length);
  return source;
}

/**
 * A `.env` file may only choose where the credentials it supplies itself are
 * sent. A base URL from `.env` with a keychain, exported, or explicit
 * credential would let any folder's `.env` redirect that credential to
 * another server, so stop before a request is built instead of silently
 * falling back to the default host.
 */
function assertEndpointScope(input: {
  baseUrl: string;
  baseUrlSource: string;
  carried: readonly CarriedCredential[];
}): void {
  if (!input.baseUrlSource.startsWith("envfile:")) return;
  if (isDefaultBaseUrl(input.baseUrl)) return;
  const foreign = input.carried.filter((credential) => credential.source !== input.baseUrlSource);
  if (foreign.length === 0) return;

  const file = input.baseUrlSource.slice("envfile:".length);
  const credentials = foreign
    .map((credential) => `${credential.key} comes from ${describeSource(credential.source)}`)
    .join(" and ");
  const keys = foreign.map((credential) => credential.key).join(" and ");
  throw new CloudflareConfigError(
    `CLOUDFLARE_BASE_URL in ${file} points at ${describeHost(input.baseUrl)}, but ${credentials}. ` +
      "A .env file can only redirect credentials it supplies itself.",
    {
      hint:
        "Export CLOUDFLARE_BASE_URL in the environment instead (SDK callers can pass baseUrl), " +
        `or put ${keys} in the same .env file. Nothing was sent.`,
    }
  );
}

/**
 * Credential keys the keychain still needs to supply. Empty when env or
 * .env already provide a complete credential, so an explicit token never
 * triggers a keychain prompt.
 */
function missingCredentialKeys(env: Env, dotenv: DotEnvFile): string[] {
  const pick = makePicker(env, dotenv, {});
  if (pick("CLOUDFLARE_API_TOKEN")) return [];
  if (pick("CLOUDFLARE_API_KEY") && pick("CLOUDFLARE_EMAIL", EMAIL_ALIASES)) return [];
  return CREDENTIAL_KEYS.filter((key) =>
    key === "CLOUDFLARE_EMAIL" ? !pick(key, EMAIL_ALIASES) : !pick(key)
  );
}

/**
 * `resolveConfig()` plus the OS keychain. Only credentials that the process
 * environment and `.env` did not supply are looked up. Set
 * `CLOUDFLARE_KEYCHAIN=0` (in env or .env), or pass `secretStore: null`, to
 * skip the lookup entirely. A keychain failure is reported in
 * `config.keychain`, never thrown.
 */
export async function loadConfig(options: LoadConfigOptions = {}): Promise<ResolvedConfig> {
  const { secretStore, overrides = {}, ...resolveOptions } = options;
  const env = resolveOptions.env ?? process.env;
  const dotenv = loadDotEnv(resolve(resolveOptions.cwd ?? process.cwd()));
  const keychainSwitch = env[KEYCHAIN_SWITCH_ENV] ?? dotenv.values[KEYCHAIN_SWITCH_ENV];

  if (secretStore === null || isKeychainDisabled(keychainSwitch)) {
    return resolveConfig(overrides, { ...resolveOptions, keychain: { status: "disabled" } });
  }

  const missing = overrides.auth ? [] : missingCredentialKeys(env, dotenv);
  if (missing.length === 0) {
    return resolveConfig(overrides, { ...resolveOptions, keychain: { status: "ok" } });
  }

  const result = await readKeychainValues(secretStore ?? bunSecretStore(), missing);
  return resolveConfig(overrides, {
    ...resolveOptions,
    keychainValues: result.values,
    keychain: result.error ? { status: result.status, error: result.error } : { status: result.status },
  });
}
