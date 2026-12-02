---
"@cloudflare-ai-toolkit/sdk": minor
"@cloudflare-ai-toolkit/cli": minor
"@cloudflare-ai-toolkit/mcp": minor
---

**Security, breaking:** `.env` is now read only from the current working folder, and a `.env` can no longer redirect credentials it does not supply.

- **Breaking:** a `.env` in a parent folder is no longer read. Run from the folder that holds it, export its variables, or move the credentials to the OS keychain with `cloudflare auth set api-token` (recommended).
- **Breaking:** a `CLOUDFLARE_BASE_URL` from `.env` is used only when the credentials in use (the token, or the API key and email) come from that same file. Otherwise `loadConfig()` throws a `CloudflareConfigError` and the CLI exits with code 3 before any request is made, naming the setting, the file, and where the credential came from. Before, any folder's `.env` could send a keychain or exported token to another server. Export `CLOUDFLARE_BASE_URL` to use it with a keychain or exported credential. `https://api.cloudflare.com` is always allowed.
- **Breaking:** the standalone binary no longer loads Bun's dotenv files (`.env.local`, `.env.<NODE_ENV>`, and Bun's own copy of `.env`) from the folder it runs in, so settings such as proxy variables there no longer apply. The SDK still reads `./.env`. Export anything you kept in the other files.
- CLI commands now exit with code 3 on any local configuration error, not only in `auth` commands.
- `ResolvedConfig` gains `baseUrlSource`, also reported by the MCP `get_credential_status` tool. `loadConfig()` and `resolveConfig()` accept `enforceEndpointScope: false` for callers that only report configuration and never send a request.
