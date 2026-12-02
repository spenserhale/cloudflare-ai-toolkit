---
title: Security
description: How the toolkit handles Cloudflare credentials.
---

# Security

## Credentials

- **The OS keychain is the persistent store with no plaintext.** `cloudflare
  auth set` writes to the macOS Keychain, Linux Secret Service, or Windows
  Credential Manager through `Bun.secrets`. There is no plaintext fallback: if
  the keychain is unavailable, the command fails with exit code 3 instead of
  writing a file.
- **Credentials never go in argv.** `auth set` reads from a hidden terminal
  prompt or from stdin (`--stdin`), never from an argument or flag, so values
  stay out of shell history and process listings.
- **Values are never printed.** `auth list`, `auth set`, `auth migrate`, and the
  MCP `get_credential_status` tool report key names, states, and sources only.
- **Explicit sources win.** Process env and `.env` outrank the keychain, so
  `op run` and CI secrets behave as before. `auth set` warns (`shadowed_by`)
  when a stored value will be ignored.
- **Only the working folder's `.env` is read.** A `.env` in a parent folder is
  ignored, so running the CLI anywhere under a checked-out repository does not
  pick up that repository's settings.
- **A `.env` cannot redirect credentials it does not supply.** A
  `CLOUDFLARE_BASE_URL` from `.env` that points anywhere but the default
  `https://api.cloudflare.com` is refused (exit code 3, nothing sent) unless
  the token or key in use comes from that same file. A `.env` in an
  untrusted folder therefore cannot send your keychain or exported token to
  another server. Under Bun, this also covers `.env.local` and
  `.env.<NODE_ENV>`, and `NODE_TLS_REJECT_UNAUTHORIZED=0` from any of them.
  See [Base URL](./configuration.md#base-url).
- **The standalone binary turns off Bun's `bunfig.toml` and dotenv loading.**
  A preload script in the folder you run from has no effect, and neither does
  a setting such as a proxy variable in one of its dotenv files. The SDK still
  reads the toolkit's own `CLOUDFLARE_*` keys from `./.env`, under the
  base-URL rule above.
  `bun run` and `bunx --bun` still load them before the toolkit starts, and a
  preload runs code the toolkit cannot stop. Start the MCP server with Bun's
  `--no-env-file` and `--config` flags, or only from folders you trust; see
  [MCP server](./configuration.md#mcp-server).
- **`CLOUDFLARE_KEYCHAIN=0` turns the keychain off completely.** No command
  reads or writes it; `auth set`, `delete`, and `migrate` exit `3` instead.
- **`auth migrate` does not edit files.** It copies `.env` credentials into the
  keychain and lists the files you still need to clean up.
- **The MCP server cannot change credentials.** It reads them on each call and
  has no tool that writes or deletes them. Agents manage credentials only
  through the CLI, where `auth delete` requires `--yes`.
- **Scope.** The keychain protects credentials at rest. It does not protect
  against code already running as your user.

## Tests

Tests never touch the real keychain. SDK and CLI unit tests inject an in-memory
`SecretStore`. Every spawned CLI or MCP process in the test suites sets
`CLOUDFLARE_KEYCHAIN=0`, and the CLI (vitest) and MCP (`bun test` preload)
suites set it globally.
