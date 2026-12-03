# @cloudflare-ai-toolkit/cli

## 0.14.1

### Patch Changes

- The Apple silicon and Intel macOS binaries are now Developer ID signed and notarized. Existing standalone installs can update with `cloudflare upgrade`.

- Updated dependencies []:
  - @cloudflare-ai-toolkit/sdk@0.14.1

## 0.14.0

### Minor Changes

- [#23](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/23) [`e6dc390`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/e6dc3909666ddc63e6db30983b2383c500ca0c08) Thanks [@spenserhale](https://github.com/spenserhale)! - **Security, breaking:** `.env` is now read only from the current working folder, and a `.env` can no longer redirect credentials it does not supply.

  - **Breaking:** a `.env` in a parent folder is no longer read. Run from the folder that holds it, export its variables, or move the credentials to the OS keychain with `cloudflare auth set api-token` (recommended).
  - **Breaking:** a `CLOUDFLARE_BASE_URL` from `.env` (other than the default `https://api.cloudflare.com`) is used only when the credentials in use (the token, or the API key and email) come from that same file. Otherwise `loadConfig()` throws a `CloudflareConfigError` and the CLI exits with code 3 before any request is made, naming the setting, the file, and where the credential came from. Before, any folder's `.env` could send a keychain or exported token to another server. Export `CLOUDFLARE_BASE_URL` to use it with a keychain or exported credential. `https://api.cloudflare.com` is always allowed.
  - **Breaking:** under Bun (`bun run`, `bunx --bun`), the same rule covers `.env.local` and `.env.<NODE_ENV>`, which Bun copies into the environment: a `CLOUDFLARE_BASE_URL` assigned in any of them counts as coming from that file, and so does `NODE_TLS_REJECT_UNAUTHORIZED=0` or `false`, which Bun applies to every request. If you export one of these while a dotenv file in the folder also assigns it, remove it from the file.
  - **Breaking:** the standalone binary no longer loads Bun's dotenv files (`.env.local`, `.env.<NODE_ENV>`, and Bun's own copy of `.env`) from the folder it runs in, so settings such as proxy variables there no longer apply. The SDK still reads `./.env`. Export anything you kept in the other files.
  - CLI commands now exit with code 3 on any local configuration error (a refused `.env` setting, missing or invalid credentials, an unavailable keychain), not only in `auth` commands. Before, missing credentials exited 1. The SDK exports `isConfigurationError()` to tell these apart from request failures.
  - `ResolvedConfig` gains `baseUrlSource`, also reported by the MCP `get_credential_status` tool. `loadConfig()` and `resolveConfig()` accept `enforceEndpointScope: false` for callers that only report configuration and never send a request, and `runtimeCopiesDotEnv` to say whether the runtime copied dotenv files into the environment (default: true under Bun). The SDK exports `readDotEnvFiles()`.
  - `cloudflare auth migrate` takes each value from the file the credential is attributed to, which under Bun can be `.env.local` or `.env.<NODE_ENV>`.
  - `CLOUDFLARE_KEYCHAIN=0` now turns the keychain off for the `auth` commands too. Before, `auth list`, `set`, `delete`, and `migrate` used the keychain regardless. Now `auth list` reports it as `disabled` without reading it, and `auth set`, `delete`, and `migrate` exit with code 3 instead of touching it. A `--dry-run` still works; `auth migrate --dry-run` reports a keychain it can't read in `keychain_error` instead of exiting.
  - The MCP setup docs show how to start the server with Bun's `--no-env-file` and `--config` flags, since Bun runs a `bunfig.toml` preload from the folder the server starts in and `bunx` ignores those flags.

### Patch Changes

- [#22](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/22) [`36e5d77`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/36e5d7707a400c7a71840e179cfa2fe6568faf38) Thanks [@spenserhale](https://github.com/spenserhale)! - Standalone binaries no longer load `bunfig.toml` from the directory they run in. A `preload` entry there could run code.

- Updated dependencies [[`e6dc390`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/e6dc3909666ddc63e6db30983b2383c500ca0c08)]:
  - @cloudflare-ai-toolkit/sdk@0.14.0

## 0.13.0

### Minor Changes

- [#20](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/20) [`44dbf8a`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/44dbf8a4a71c93e5a88a93e9836e81cfb4253933) Thanks [@spenserhale](https://github.com/spenserhale)! - Update a single zone or account Rulesets rule with `cloudflare rulesets rules update` and `CloudflareClient.updateRulesetRule`. Accept a native rule definition from a file or stdin, check expected versions, and preview validation with a server-side dry run.

### Patch Changes

- Updated dependencies [[`44dbf8a`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/44dbf8a4a71c93e5a88a93e9836e81cfb4253933)]:
  - @cloudflare-ai-toolkit/sdk@0.13.0

## 0.12.1

### Patch Changes

- [#18](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/18) [`d9f889b`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/d9f889b4971664c54e2a3819ef2581166e1a9f4e) Thanks [@spenserhale](https://github.com/spenserhale)! - Accept `errors: null` and `messages: null` in Cloudflare response envelopes. Some endpoints, including `GET /accounts/{id}/workers/domains`, return `null` instead of `[]` on success, so `workers domains list` failed with `Malformed Cloudflare response ... invalid envelope or result`.

- Updated dependencies [[`d9f889b`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/d9f889b4971664c54e2a3819ef2581166e1a9f4e)]:
  - @cloudflare-ai-toolkit/sdk@0.12.1

## 0.12.0

### Minor Changes

- [#17](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/17) [`826739b`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/826739b6042317fd38c30b847ebca2dc767baa72) Thanks [@spenserhale](https://github.com/spenserhale)! - Add read-only, account-scoped list metadata and contents inventory to resolve
  Bulk Redirect and custom IP-list references. Preserve typed items and redirect
  parameters, expose bounded pagination and complete collection, validate failed
  or incomplete reads, and redact credential-bearing values and URLs.
  Reject malformed IP/CIDR data, duplicate identities, and inconsistent pagination
  totals. Document redaction and large-export limits and verify source-snapshot
  provenance when collecting referenced list contents.

- [#16](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/16) [`ecff293`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/ecff2938767e7d54d3a437a91b167c442cb5f5fe) Thanks [@spenserhale](https://github.com/spenserhale)! - Add account-scoped read-only Worker settings, source metadata/private export,
  deployment history, version summaries and pinned Beta version module inspection.
  Resolve existing route and production custom-domain assignments without guessing
  legacy environments. Preserve binding resource references while hiding values;
  expose pagination, unavailable data and failed reads explicitly. Source stays in
  optional private local artifacts rather than stdout. No live writes or release.
  Parse the documented version-history items wrapper and preserve valid empty,
  nullable and targeted-placement runtime settings.

- [#14](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/14) [`56b6292`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/56b6292a81a53f95c5df967a98cbfc864494c8f0) Thanks [@spenserhale](https://github.com/spenserhale)! - Replace retired WAF list/get calls with Rulesets custom-phase reads, preserving
  compatibility fields and exposing native rule order, parameters, and source.
  Add scoped Rulesets and read-only zone settings, bot settings, Worker assignments,
  Page Rules, Managed Transforms, and URL normalization inventory. Preserve read
  failures, expose pagination and phase absence, and redact credential-bearing output.

### Patch Changes

- Updated dependencies [[`826739b`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/826739b6042317fd38c30b847ebca2dc767baa72), [`ecff293`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/ecff2938767e7d54d3a437a91b167c442cb5f5fe), [`56b6292`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/56b6292a81a53f95c5df967a98cbfc864494c8f0)]:
  - @cloudflare-ai-toolkit/sdk@0.12.0

## 0.11.0

### Minor Changes

- Store Cloudflare credentials in the OS keychain (macOS Keychain, Linux Secret Service, Windows Credential Manager) through `Bun.secrets`, so the CLI and MCP server work with no `.env` and no MCP `env` block.

  - **SDK:** new async `loadConfig()` reads credentials that the process env and nearest `.env` did not supply from the keychain (service `cloudflare-ai-toolkit`, entries named by env var). Precedence is env > `.env` > keychain; when a token and a Global API Key both resolve, the higher source wins. The result adds `credentialSources`, `keychain` (`ok`, `disabled`, `unavailable`), and `envFile`. A keychain failure is reported, never thrown; `CLOUDFLARE_KEYCHAIN=0` or `secretStore: null` skips it. Also exports `SecretStore`, `bunSecretStore()`, `readKeychainValues()`, `readDotEnv()`, and `CloudflareConfigError`. `resolveConfig()` stays synchronous and keychain-free.
  - **CLI:** `cloudflare auth set|list|delete|migrate`. `set` reads from a hidden prompt or `--stdin`, never argv, and warns when env or `.env` still shadows the stored value. `delete` requires `--yes`; mutations take `--dry-run`. `migrate` copies `.env` credentials into the keychain and lists the files to clean up without editing them. Exit codes: 2 usage, 3 keychain unavailable. Every command now loads config through `loadConfig()`.
  - **MCP:** every tool reads the keychain on each call, so rotated keys apply without a restart. New read-only `get_credential_status` reports credential sources and keychain state without values. No tool writes or deletes credentials.
  - Keychain lookup needs the Bun runtime (standalone binary, `bun run`, `bunx --bun`). Under Node it reports `unavailable` and env/`.env` credentials keep working.

### Patch Changes

- Updated dependencies []:
  - @cloudflare-ai-toolkit/sdk@0.11.0

## 0.10.0

### Minor Changes

- Add domain search, availability checks, and registration through the Cloudflare Registrar API (beta).

  - **SDK:** `searchDomains`, `checkDomains`, `registerDomain`, `getRegistrationStatus`, `getRegistration`, and `listRegistrations` on `CloudflareClient`. Each accepts `sandbox: true` to target Cloudflare's non-billing `/registrar-sandbox` mirror. New helpers: `prepareDomainRegistration`/`assessRegistration`, which gate a purchase on a fresh registry check and an optional price ceiling, and `waitForRegistration`, which polls a workflow to a terminal state without re-submitting it.
  - **CLI:** `cloudflare registrar search|check|register|status|get|list`. `register` re-checks availability, refuses premium or unavailable domains and prices above `--maxPrice`, shows the price, and requires typing `yes` (or `--yes`). It waits for in-progress registrations and accepts `--contact <file.json>` for accounts without a default registrant contact.
  - **MCP:** `search_domains`, `check_domains`, `register_domain`, `get_domain_registration_status`, `get_domain_registration`, and `list_domain_registrations`. `register_domain` is annotated destructive and requires the user-approved `maxRegistrationCost` and `currency`; it refuses instead of buying when the live price is higher.
  - **Permissions:** every MCP tool now declares `readOnlyHint` (and `destructiveHint` for tools that change or remove state), so clients such as Claude's connector settings list read and write tools separately and let administrators set Always allow, Ask, or Block per tool.
  - **Errors:** new SDK `describeError` explains failures by default with the Cloudflare code, request, required permission, what the HTTP status means, known fixes, and a docs link. Every MCP tool and CLI command uses it.

### Patch Changes

- Updated dependencies []:
  - @cloudflare-ai-toolkit/sdk@0.10.0

## 0.9.0

- Declare the bundled SDK's zod runtime dependency directly for isolated Node installs.

### Minor Changes

- Add DNS record creation with required type, name and content, optional TTL, proxy status and comment, and JSON output including the created record ID. Preserve spaces in quoted TXT content and report API validation errors and DNS Write permission guidance.

  Expose `create_dns_record` in MCP with the same SDK validation, returned ID, and API permission guidance.

### Patch Changes

- Updated dependencies []:
  - @cloudflare-ai-toolkit/sdk@0.9.0

## 0.8.0

### Minor Changes

- [#12](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/12) [`8169a08`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/8169a0880e4ed0e2b6226c92c6702db75738c5a2) Thanks [@spenserhale](https://github.com/spenserhale)! - Search audit logs across all pages, and fix audit filters the API was ignoring.

  - Fix: `listAuditLogs` sent `resourceType` as `resource.type` and `actorIp` as
    `actor_ip`. The audit endpoint ignores query params it doesn't recognize, so
    both filters did nothing and the API returned unfiltered rows. They now send
    `resource_type` and `actor_ip_address`. A new `filters` param takes any
    server-side field by its API name (`resource_product`, `raw_method`,
    `zone_name`, ...). Values can repeat, and each field also has a `.not` form
    for exclusion.
  - SDK: `searchAuditLogs()` is an async generator that follows cursors to the
    end. It splits the range into time windows, queries them in parallel, yields
    events in order, retries 429/5xx with backoff, and stops at `maxResults` or
    when aborted. Also added: `parseAuditTime` (accepts `7d` / `24h` / dates),
    `resolveAuditRange` (clamps `since` to the 18-month limit and warns, instead
    of returning a 400), `buildAuditLogPredicate` (regex and `field=value`
    matching on the client), `AuditFacetCounter`, `diagnoseEmptyAuditSearch`, and
    `getCustomHostnameHistory`.
  - CLI: `cloudflare audit logs search` streams NDJSON or TSV as rows arrive, so
    Ctrl-C keeps what's already printed and exits 130. Progress goes to stderr.
    Flags cover every server-side filter (`--product`, `--resource-type`,
    `--zone`, `--actor`, `--action`, `--method`, `--status`, ...). It also has
    `--first`, `--max-results`, `--match`, `--where`, `--fields`, and
    `--format ndjson|tsv|json|toon`. `purge_cache` events are excluded unless you
    pass `--include-purge`. When a search returns nothing, it suggests the field
    you probably meant (e.g. `custom_hostnames` is a `resource.product`, not a
    `resource.type`).
    `cloudflare audit logs facets` counts values per field so you can see what's
    there before you filter. `cloudflare custom-hostnames history <hostname>`
    prints a create/update/delete timeline and flags delete-then-recreate pairs.
    `audit logs list` gains `--product`. Every flag now also accepts kebab-case
    (`--resource-type` as well as `--resourceType`).
  - MCP: new `search_audit_logs`, `audit_log_facets`, and
    `custom_hostname_history` tools. `list_audit_logs` gains `product`.

### Patch Changes

- Updated dependencies [[`8169a08`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/8169a0880e4ed0e2b6226c92c6702db75738c5a2)]:
  - @cloudflare-ai-toolkit/sdk@0.8.0

## 0.7.0

### Minor Changes

- [#10](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/10) [`503fa92`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/503fa928a7a75c800b1d5c078c1cebb2876d5905) Thanks [@spenserhale](https://github.com/spenserhale)! - Add read-only Cloudflare Tunnel (cloudflared) inspection

  - SDK: `CloudflareClient.listTunnels(params)` calls
    `GET /accounts/{account_id}/cfd_tunnel` with name, status, deleted, prefix,
    and paging filters. `getTunnel(tunnelId)` and
    `listTunnelConnections(tunnelId)` fetch one tunnel and its running
    connectors; `getTunnelInfo(tunnelId)` returns both. The tunnel object's own
    `connections` field is deprecated by Cloudflare and always empty, so
    connectors come from `/cfd_tunnel/{tunnel_id}/connections`. A 403 reports
    the required `Cloudflare Tunnel Read` permission.
  - CLI: `cloudflare tunnels list [<name>]` lists tunnels, hiding deleted ones
    unless `--includeDeleted` is passed. `cloudflare tunnels info <tunnel-id|name>`
    shows the tunnel's status and each connector's version, architecture, colos,
    and origin IP. A name that matches no tunnel, or more than one, is an error.
  - MCP: new `list_tunnels` and `get_tunnel` tools.

### Patch Changes

- Updated dependencies [[`503fa92`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/503fa928a7a75c800b1d5c078c1cebb2876d5905)]:
  - @cloudflare-ai-toolkit/sdk@0.7.0

## 0.6.0

### Minor Changes

- [`c4313b8`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/c4313b8a8a486610cc69bc30ddec6668bf7af7fc) Thanks [@spenserhale](https://github.com/spenserhale)! - Add DNS record deletion

  - SDK: `CloudflareClient.deleteDnsRecord(zoneId, recordId)` calls
    `DELETE /zones/{zone_id}/dns_records/{dns_record_id}`. A 403 reports the
    required `DNS Write` permission like the other DNS endpoints.
  - CLI: `cloudflare dns records delete <zone-id> <record-id>...` deletes one or
    more records. It prompts for confirmation, and refuses to run
    non-interactively unless `--yes` is passed. Records are deleted one at a
    time and the command stops at the first failure, listing the records that
    were already deleted.
  - MCP: new `delete_dns_record` tool.

- [`75c869c`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/75c869c0c560e1dc5b7e79dbc8fcb37806ccb08c) Thanks [@spenserhale](https://github.com/spenserhale)! - Report elapsed time while a Log Explorer query is in flight

  Log Explorer queries routinely run for minutes, and until now `log-explorer
query` gave no sign of life — indistinguishable from a hung CLI. It now emits
  periodic notices while waiting:

  ```
  $ cloudflare log-explorer query --json --sql "..." > rows.json
  Still running... 30s elapsed.
  Still running... 1m00s elapsed.
  Completed in 1m14s (482 rows).
  ```

  - Notices go to **stderr**, so `--json` stdout stays byte-for-byte pipeable to a
    file or `jq`.
  - On by default when stderr is a TTY, off otherwise, so redirected and CI runs
    stay quiet. `--progress` / `--noProgress` force it either way.
  - `--progressInterval <seconds>` tunes the cadence (default 30).

  The endpoint is synchronous and exposes no job handle, so this reports elapsed
  wall time rather than server-side query progress. Cloudflare's gateway aborts
  these queries with an `HTTP 524` at a measured 120s, which is the useful upper
  bound on the interval.

- [`558b05c`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/558b05c0eddeff459f2e09cf90369d409dbdf495) Thanks [@spenserhale](https://github.com/spenserhale)! - Add API token permission introspection to the SDK, CLI, and MCP server

  Answering "does this token have permission to do X" previously meant attempting
  a reversible write and reading the failure. Cloudflare does expose the answer,
  so surface it.

  **SDK**

  - `getApiToken(tokenId?, accountId?)` fetches a token's full definition. It
    defaults to the calling token, resolving its own ID via `verifyToken`.
  - `getTokenPermissions(tokenId?, accountId?)` flattens the token's policies into
    one entry per permission group, each carrying its own effect, scope
    (user/account/zone), and resources.
  - `listTokenPermissionGroups({name, scope, accountId})` returns the assignable
    permission-group catalog, which is how a name resolves to a stable ID.
  - `verifyToken` now takes an optional `accountId` for account-owned tokens.
  - New pure helpers, usable without a client: `checkTokenPermissions`,
    `permissionMatchesQuery`, `flattenTokenPolicies`, `flattenPolicyResources`,
    `deriveTokenPermissionScope`, `normalizePermissionQuery`,
    `readPermissionGroupScopes`, and `suggestPermissionNames`.

  **CLI** — `cloudflare tokens verify | show | permissions | groups`

  `tokens permissions --check "<name|id>"` is repeatable and gates on exit status,
  following `grep`'s convention: `0` every check granted, `1` at least one
  definitively not granted, `2` the question could not be answered. The third code
  is deliberate — collapsing it into `1` would report "you lack this permission"
  when the truth is "nobody could tell".

  **MCP** — `verify_api_token`, `get_api_token`, `get_token_permissions`,
  `check_token_permissions`, `list_token_permission_groups`.

  **Matching semantics.** Cloudflare documents a permission group's `id` as the
  stable key and its `name` as "cosmetic and subject to change", so checks match
  on either. Name matching is case-insensitive, treats the dashboard's `Edit` as
  the API's `Write`, and accepts a leading scope word — `Zone:Config Rules:Edit`,
  `Config Rules Write`, and the group's ID all match the same permission. A query
  is granted only if it matches an `allow` and no `deny`; a matching deny anywhere
  makes the check report not-granted, since as a gate a false negative costs a
  retry while a false positive costs a failed write.

  **Required permission.** Only `tokens verify` works with any token; it confirms
  the token is active but returns no scope. Reading a token's own policies needs
  `User -> API Tokens -> Read` on the token itself, and without it Cloudflare
  answers `403` code `9109` — which reads like a generic authorization failure, so
  the CLI names the missing permission and points at `tokens verify` as the
  fallback.

### Patch Changes

- Updated dependencies [[`c4313b8`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/c4313b8a8a486610cc69bc30ddec6668bf7af7fc), [`fa67727`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/fa677273149ffed7461207be4da9141ce7c44f82), [`cd06372`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/cd063729793610ec627eeffa787fd423b763ca54), [`558b05c`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/558b05c0eddeff459f2e09cf90369d409dbdf495)]:
  - @cloudflare-ai-toolkit/sdk@0.6.0

## 0.5.0

### Minor Changes

- [`54b2612`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/54b26123a96831ca939844ca98ebf0f94ac6caff) Thanks [@spenserhale](https://github.com/spenserhale)! - Read and modify zone custom (vanity) nameservers

  Zone custom nameservers (ZCNS) are now a first-class surface across all three
  packages, backed by `PATCH /zones/{zone_id}` with `vanity_name_servers`.

  - SDK: `getZoneVanityNameServers`, `setZoneVanityNameServers`, and
    `clearZoneVanityNameServers` return a focused result carrying the configured
    names, the IPv4/IPv6 glue addresses Cloudflare assigned to them, and the
    Cloudflare nameservers they replace. `PATCH /zones/{zone_id}` now reports the
    `Zone Write` permission hint on failure.
  - CLI: `cloudflare zones vanity-ns get|set|clear`. `set` validates the names
    against the zone before spending a request, and both writes confirm before
    changing authoritative DNS. `zones get` gained a `Vanity NS` line.
  - MCP: `get_zone_vanity_nameservers`, `set_zone_vanity_nameservers`, and
    `clear_zone_vanity_nameservers`.

### Patch Changes

- Updated dependencies [[`54b2612`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/54b26123a96831ca939844ca98ebf0f94ac6caff)]:
  - @cloudflare-ai-toolkit/sdk@0.5.0

## 0.4.0

### Minor Changes

- [`6b421a7`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/6b421a73bebe913aeac121f937de82d91552e916) Thanks [@spenserhale](https://github.com/spenserhale)! - Make `cloudflare upgrade` install-method aware.

  - Standalone binary installs (from `scripts/install.sh`) self-update from GitHub Releases as before (SHA256-verified).
  - npm/bun/pnpm global installs are now detected from the CLI's real path inside global `node_modules` and upgraded through their owning package manager: `npm install -g @cloudflare-ai-toolkit/cli@<version>`, `bun add -g`, or `pnpm add -g`. Previously these installs exited with an error telling the user to upgrade manually.
  - `--check` reports update availability for both install methods without installing.
  - Unrecognized layouts (source checkouts) and yarn installs fall back to actionable manual instructions instead of a dead end.

### Patch Changes

- Updated dependencies []:
  - @cloudflare-ai-toolkit/sdk@0.4.0

## 0.3.0

### Minor Changes

- [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22) Thanks [@spenserhale](https://github.com/spenserhale)! - Add custom hostname lifecycle (create/update/delete) across SDK, CLI, and MCP, completing the existing list/get support.

  - **SDK**: new `createCustomHostname(params, zoneId?)`, `updateCustomHostname(id, params, zoneId?)` (PATCH; partial updates validated to require at least one field; resending SSL config retriggers DCV), and `deleteCustomHostname(id, zoneId?)` on `CloudflareClient`. Adds `CustomHostnameSslInput`/`CustomHostnameSslSettings` schemas (method, wildcard, certificate authority, TLS settings) and permission hints for POST/PATCH/DELETE (`SSL and Certificates Write`).
  - **CLI**: new `cloudflare custom-hostnames create <hostname>` (`--sslMethod http|txt|email`, `--sslWildcard`, `--certificateAuthority`, `--customOriginServer`, `--customOriginSni`, `--metadata <json>`), `custom-hostnames update <id>`, and `custom-hostnames delete <id> [--yes]` with interactive confirmation that refuses to run non-interactively without `--yes`.
  - **MCP**: new `create_custom_hostname`, `update_custom_hostname`, and `delete_custom_hostname` tools.

- [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22) Thanks [@spenserhale](https://github.com/spenserhale)! - Add full Log Explorer dataset management across SDK, CLI, and MCP.

  - **SDK**: new methods on `CloudflareClient` — `listLogExplorerDatasets(params?, overrides?)` (with `includeZones`), `listAvailableLogExplorerDatasets(params?, overrides?)` (dataset types, schemas, timestamp fields), `getLogExplorerDataset`, `updateLogExplorerDataset` (enable/disable ingest, field allowlist, Logpush filter set/clear, deletion protection), and `deleteLogExplorerDataset`. `LogExplorerDataset` now types `fields`, `filter`, and `deletion_protection`; adds `LogExplorerDatasetField` and `AvailableLogExplorerDataset` schemas plus permission hints (`Logs Read` for dataset reads, `Logs Edit` for update/delete).
  - **CLI**: new `cloudflare log-explorer datasets list [--includeZones]`, `datasets available`, `datasets get <dataset-id>` (prints enabled/disabled field checklist and filter), `datasets update <dataset-id> --enabled true|false [--fields a,b] [--filter expr] [--deletionProtection bool]`, and `datasets delete <dataset-id> [--yes]` with interactive confirmation that refuses to run non-interactively without `--yes`. `get`/`update`/`delete` address datasets by the `dataset_id` shown by `datasets list`.
  - **MCP**: new `list_log_explorer_datasets`, `list_available_log_explorer_datasets`, `get_log_explorer_dataset`, `update_log_explorer_dataset`, and `delete_log_explorer_dataset` tools.

- [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22) Thanks [@spenserhale](https://github.com/spenserhale)! - Add redirect rule management across SDK, CLI, and MCP via the Rulesets Engine `http_request_dynamic_redirect` phase.

  - **SDK**: new methods on `CloudflareClient` — `listRedirectRules(zoneId?)` (reads the phase entrypoint ruleset; returns `{ rulesetId, rules }`, empty when none exists), `getRedirectRule(ruleId, zoneId?)`, `createRedirectRule(params, zoneId?)` (flat `targetUrl`/`targetExpression` + `statusCode` + `preserveQueryString` params; creates the entrypoint via PUT if absent; supports `dryRun` validation), `updateRedirectRule(ruleId, params, zoneId?)` (partial PATCH — target/status changes merge with the rule's current from_value), and `deleteRedirectRule(ruleId, zoneId?)`. Adds `RedirectRule`, `Ruleset`, `RedirectStatusCode` (301|302|303|307|308), `REDIRECT_RULE_PHASE` schemas/consts plus permission hints (`Rulesets Read`/`Rulesets Edit`).
  - **CLI**: new `cloudflare redirects list|get|create|update|delete`. `create` takes `--expression` plus exactly one of `--targetUrl`/`--targetExpression`, with `--statusCode`, `--preserveQueryString`, `--enabled`, and `--dryRun` (validate without saving). `update` is partial — pass only what changes. `delete` prompts and refuses non-interactively without `--yes`.
  - **MCP**: new `list_redirect_rules`, `get_redirect_rule`, `create_redirect_rule` (with dryRun), `update_redirect_rule`, and `delete_redirect_rule` tools.

- [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22) Thanks [@spenserhale](https://github.com/spenserhale)! - Add WAF firewall rules (custom rules) support across SDK, CLI, and MCP via the `/zones/{id}/firewall/rules` API.

  - **SDK**: new methods on `CloudflareClient` — `listFirewallRules(params?, zoneId?)` (filter by action, description substring, paused state, with pagination), `getFirewallRule(ruleId, zoneId?)`, `createFirewallRule(params, zoneId?)`, `updateFirewallRule(ruleId, params, zoneId?)` (PUT; action + expression required), and `deleteFirewallRule(ruleId, zoneId?)`. The create/update APIs take a flat `expression` and wrap it into the `filter` object the API expects. Adds `FirewallRule`, `FirewallFilter`, `FirewallRuleAction` (block|challenge|js_challenge|managed_challenge|allow|log|bypass), and `FirewallRuleProduct` schemas plus permission hints (`Firewall Services Read` for reads, `Firewall Services Write` for writes).
  - **CLI**: new `cloudflare waf rules list|get|create|update|delete`. `create` takes `--action` and `--expression` (Cloudflare rules language) with `--paused true` for staging; `update` documents the PUT semantics (resend current values to keep them); `delete` prompts and refuses non-interactively without `--yes`. `get` prints the full filter expression, priority, and paused state.
  - **MCP**: new `list_firewall_rules`, `get_firewall_rule`, `create_firewall_rule`, `update_firewall_rule`, and `delete_firewall_rule` tools.

- [`209b63f`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/209b63fd3a260c1656f4114bcceeadee337e63eb) Thanks [@spenserhale](https://github.com/spenserhale)! - Add zone search and custom hostname (SSL for SaaS) support across SDK, CLI, and MCP.

  - **SDK**: new `listZones(params?)`, `getZone(zoneId?)`, `listCustomHostnames(params?, zoneId?)`, and `getCustomHostname(customHostnameId, zoneId?)` methods on `CloudflareClient`. Zone name and account name filters accept Cloudflare's operator prefixes (`nameOperator: "contains"` sends `?name=contains:...`; `equal` is the default and sends the bare value). Adds Zod schemas (`Zone`, `ListZonesParams`, `CustomHostname`, `CustomHostnameSsl`, `ListCustomHostnamesParams`, …), a shared `ResultInfoSchema` for `result_info` pagination metadata, and permission hints for `/zones` (`Zone Read`) and `/zones/{id}/custom_hostnames` (`SSL and Certificates Read`).
  - **CLI**: new `cloudflare zones list [name]` (exact match by default, `--operator contains` etc. for partial search, plus `--status`, `--type`, `--accountId`, `--accountName`, `--match`, `--order`, `--direction`, pagination) and `cloudflare zones get [zone-id]`. New `cloudflare custom-hostnames list` and `cloudflare custom-hostnames get <custom-hostname-id>`; the detail view prints hostname `status` and `ssl.status` side by side along with DCV validation records, validation errors, and ownership challenges, and states whether the hostname is ready for production traffic. Zone ID falls back to `CLOUDFLARE_ZONE_ID`.
  - **MCP**: new `list_zones`, `get_zone`, `list_custom_hostnames`, and `get_custom_hostname` tools registered on the FastMCP server.

### Patch Changes

- Updated dependencies [[`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22), [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22), [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22), [`0646839`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/0646839f303bda61c1b55c98ad8f0c491ec56f22), [`209b63f`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/209b63fd3a260c1656f4114bcceeadee337e63eb)]:
  - @cloudflare-ai-toolkit/sdk@0.3.0

## 0.2.0

### Minor Changes

- [#4](https://github.com/spenserhale/cloudflare-ai-toolkit/pull/4) [`37e1ee4`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/37e1ee4fe70f0882b6be057cd05dfcd8839c7f0b) Thanks [@spenserhale](https://github.com/spenserhale)! - Add Cloudflare Log Explorer support across SDK, CLI, and MCP.

  - **SDK**: new `queryLogExplorer(params, overrides?)` and `enableLogExplorerDataset(params, overrides?)` methods on `CloudflareClient`. Scope resolves from the `scope` parameter (`"account" | "zone"`), then falls back to `zoneId` > `accountId` from config. Adds Zod schemas (`QueryLogExplorerParams`, `QueryLogExplorerResult`, `LogExplorerDataset`, etc.) and permission hints for `/logs/explorer/...` routes.
  - **CLI**: new `cloudflare log-explorer query` (accepts `--sql`, `--file`, or `--stdin`) and `cloudflare log-explorer datasets enable <dataset>` commands. TOON output by default, `--json` for machine-readable; `--scope`, `--account-id`, `--zone-id` overrides supported.
  - **MCP**: new `query_log_explorer` and `enable_log_explorer_dataset` tools registered on the FastMCP server.

### Patch Changes

- Updated dependencies [[`37e1ee4`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/37e1ee4fe70f0882b6be057cd05dfcd8839c7f0b)]:
  - @cloudflare-ai-toolkit/sdk@0.2.0

## 0.1.2

### Patch Changes

- [`dad69bf`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/dad69bf4aef0eb0ccf7af44ea4aeb71127ed70ee) Thanks [@spenserhale](https://github.com/spenserhale)! - Fix cross-package dependency versions, tag pushing, and binary compilation.

  - `scripts/publish.sh` now runs `bun update --lockfile-only` before publishing so that `bun publish` resolves `workspace:*` against the bumped versions. Upstream bugs [oven-sh/bun#18906](https://github.com/oven-sh/bun/issues/18906) and [#20477](https://github.com/oven-sh/bun/issues/20477) cause `bun publish` to read workspace sibling versions from the lockfile (not live `package.json`), and `bun install` / `--force` / `--no-frozen-lockfile` silently skip refreshing those records. In 0.1.1, cli and mcp were published with `sdk@0.1.0` as a dep; in 0.1.2 they correctly reference the matching `sdk@0.1.2`.
  - Root `version` script (`bun run version`) now also runs `bun update --lockfile-only`, so the Version Packages PR includes the refreshed lockfile.
  - `scripts/publish.sh` now creates local git tags per package after each successful publish, restoring the tag-push step that `changesets/action` expects.
  - Drop `--bytecode` from the binary compile step. The flag is incompatible with top-level `await` at parse time and causes the compiled binary to hang at runtime for our entrypoint. We'll revisit once Bun stabilizes bytecode support for ESM entrypoints.

- Updated dependencies [[`dad69bf`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/dad69bf4aef0eb0ccf7af44ea4aeb71127ed70ee)]:
  - @cloudflare-ai-toolkit/sdk@0.1.2

## 0.1.1

### Patch Changes

- [`20f5163`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/20f5163861b0bea0916daa433194fd4a8bc5babb) Thanks [@spenserhale](https://github.com/spenserhale)! - Fix npm install errors caused by `workspace:*` leaking into published tarballs.

  - Switch publish flow from `changeset publish` (via `npm publish`) to `bun publish`, which rewrites Bun workspace protocol specifiers to concrete versions on publish.
  - CLI: add `cloudflare upgrade` subcommand for self-updating the standalone binary against the latest GitHub Release (with `--check`, `--force`, and `--version` flags; SHA256 verified).
  - Binaries: compile with `--bytecode` for ~2x faster startup, pin Bun version for reproducibility.
  - README: lead with the standalone binary install via `scripts/install.sh`; document the `cloudflare upgrade` flow.

  Known tradeoff: `bun publish` does not yet support npm provenance / OIDC trusted publishing, so the npm tarballs no longer carry sigstore attestations. The standalone binaries remain the primary distribution path and keep their SHA256 verification against the GitHub Release.

- Updated dependencies [[`20f5163`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/20f5163861b0bea0916daa433194fd4a8bc5babb)]:
  - @cloudflare-ai-toolkit/sdk@0.1.1

## 0.1.0

### Minor Changes

- [`3ccdb2a`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/3ccdb2ac948c300a71a9a772abbf4f119d73b36d) Thanks [@spenserhale](https://github.com/spenserhale)! - Initial public release of the Cloudflare Toolkit.

  - `@cloudflare-ai-toolkit/sdk` — typed Cloudflare client covering resources, audit logs, DNS, and cache purge.
  - `@cloudflare-ai-toolkit/cli` — `cloudflare` command built on Stricli, with TOON/JSON output and confirmation gates on destructive cache purges.
  - `@cloudflare-ai-toolkit/mcp` — `cloudflare-mcp` stdio MCP server exposing the SDK to AI assistants.

### Patch Changes

- Updated dependencies [[`3ccdb2a`](https://github.com/spenserhale/cloudflare-ai-toolkit/commit/3ccdb2ac948c300a71a9a772abbf4f119d73b36d)]:
  - @cloudflare-ai-toolkit/sdk@0.1.0
