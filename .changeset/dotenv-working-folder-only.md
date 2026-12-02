---
"@cloudflare-ai-toolkit/sdk": minor
"@cloudflare-ai-toolkit/cli": minor
"@cloudflare-ai-toolkit/mcp": minor
---

**Security, breaking:** `.env` is now read only from the current working folder, and a `.env` can no longer redirect credentials it does not supply.

- **Breaking:** a `.env` in a parent folder is no longer read. Run from the folder that holds it, export its variables, or move the credentials to the OS keychain with `cloudflare auth set api-token` (recommended).
- **Breaking:** a `CLOUDFLARE_BASE_URL` from `.env` (other than the default `https://api.cloudflare.com`) is used only when the credentials in use (the token, or the API key and email) come from that same file. Otherwise `loadConfig()` throws a `CloudflareConfigError` and the CLI exits with code 3 before any request is made, naming the setting, the file, and where the credential came from. Before, any folder's `.env` could send a keychain or exported token to another server. Export `CLOUDFLARE_BASE_URL` to use it with a keychain or exported credential. `https://api.cloudflare.com` is always allowed.
- **Breaking:** under Bun (`bun run`, `bunx --bun`), the same rule covers `.env.local` and `.env.<NODE_ENV>`, which Bun copies into the environment: a `CLOUDFLARE_BASE_URL` assigned in any of them counts as coming from that file, and so does `NODE_TLS_REJECT_UNAUTHORIZED=0` or `false`, which Bun applies to every request. If you export one of these while a dotenv file in the folder also assigns it, remove it from the file.
- **Breaking:** the standalone binary no longer loads Bun's dotenv files (`.env.local`, `.env.<NODE_ENV>`, and Bun's own copy of `.env`) from the folder it runs in, so settings such as proxy variables there no longer apply. The SDK still reads `./.env`. Export anything you kept in the other files.
- CLI commands now exit with code 3 on any local configuration error (a refused `.env` setting, missing or invalid credentials, an unavailable keychain), not only in `auth` commands. Before, missing credentials exited 1. The SDK exports `isConfigurationError()` to tell these apart from request failures.
- `ResolvedConfig` gains `baseUrlSource`, also reported by the MCP `get_credential_status` tool. `loadConfig()` and `resolveConfig()` accept `enforceEndpointScope: false` for callers that only report configuration and never send a request, and `runtimeCopiesDotEnv` to say whether the runtime copied dotenv files into the environment (default: true under Bun). The SDK exports `readDotEnvFiles()`.
- `cloudflare auth migrate` takes each value from the file the credential is attributed to, which under Bun can be `.env.local` or `.env.<NODE_ENV>`.
- `CLOUDFLARE_KEYCHAIN=0` now turns the keychain off for the `auth` commands too. Before, `auth list`, `set`, `delete`, and `migrate` used the keychain regardless. Now `auth list` reports it as `disabled` without reading it, and `auth set`, `delete`, and `migrate` exit with code 3 instead of touching it. A `--dry-run` still works; `auth migrate --dry-run` reports a keychain it can't read in `keychain_error` instead of exiting.
- The MCP setup docs show how to start the server with Bun's `--no-env-file` and `--config` flags, since Bun runs a `bunfig.toml` preload from the folder the server starts in and `bunx` ignores those flags.
