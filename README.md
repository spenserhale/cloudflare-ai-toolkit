# Cloudflare Toolkit

Cloudflare integration tools — a typed SDK, a standalone CLI, and an MCP server.

## Packages

| Package | Description |
|---------|-------------|
| [`@cloudflare-ai-toolkit/sdk`](./packages/sdk) | Core SDK with types, API client, and business logic |
| [`@cloudflare-ai-toolkit/cli`](./packages/cli) | Command-line interface (Stricli) |
| [`@cloudflare-ai-toolkit/mcp`](./packages/mcp) | MCP server for AI assistants (FastMCP) |

## Install the CLI

### Recommended: standalone binary

No Node.js, no npm, no PATH conflicts. One file.

**macOS and Linux:**

```bash
curl -fsSL https://raw.githubusercontent.com/spenserhale/cloudflare-ai-toolkit/main/scripts/install.sh | sh
```

The script detects your OS + architecture, downloads the matching binary from
the [latest release](https://github.com/spenserhale/cloudflare-ai-toolkit/releases/latest),
verifies its SHA256, and installs to `$HOME/.local/bin/cloudflare`. Pin a
specific version with `CLOUDFLARE_TOOLKIT_VERSION=v0.1.1` or change the install
directory with `CLOUDFLARE_TOOLKIT_INSTALL=$HOME/bin`.

**Windows:** grab `cloudflare-windows-x64.exe` from the
[latest release](https://github.com/spenserhale/cloudflare-ai-toolkit/releases/latest)
and put it on your `PATH`.

**Updating:** re-run the install command, or use the built-in:

```bash
cloudflare upgrade          # install latest
cloudflare upgrade --check  # check without installing
```

`cloudflare upgrade` knows how the CLI was installed: standalone binaries
self-update from GitHub Releases (SHA256-verified), while npm/bun/pnpm global
installs upgrade through their own package manager
(`npm install -g`, `bun add -g`, or `pnpm add -g`).

Available binaries: `cloudflare-linux-{x64,arm64}`, `cloudflare-darwin-{x64,arm64}`,
`cloudflare-windows-x64.exe`. A `.sha256` sits next to each one; an aggregated
`SHASUMS256.txt` is attached to the release.

### Alternative: install from npm

Useful inside Node projects or if you want the CLI available via `npx`:

```bash
npm install -g @cloudflare-ai-toolkit/cli
# or: bun add -g @cloudflare-ai-toolkit/cli
# or: pnpm add -g @cloudflare-ai-toolkit/cli

# one-off:
npx @cloudflare-ai-toolkit/cli audit logs list --help
```

## Teach your AI agents about the CLI

If you use Claude Code (or any agent that supports
[open agent skills](https://skills.sh/)), install the `cloudflare-cli` skill.
Future sessions will know the `cloudflare` binary is on your machine and reach
for it instead of hand-rolling `curl` against `api.cloudflare.com`:

```bash
npx skills add spenserhale/cloudflare-ai-toolkit@cloudflare-cli
```

The skill is a short reference — command tree, auth env vars, and guidance on
when to use each subcommand — and triggers whenever a user mentions Cloudflare,
cache purging, DNS records, or audit logs.

## Use the SDK in your code

```bash
npm install @cloudflare-ai-toolkit/sdk
```

```ts
import { CloudflareClient } from "@cloudflare-ai-toolkit/sdk";

const cf = new CloudflareClient({
  auth: { type: "apiToken", token: process.env.CLOUDFLARE_API_TOKEN! },
});
```

## Use the MCP server

For Claude Desktop and other MCP-compatible hosts. Store the token in the OS
keychain once (`cloudflare auth set api-token`), then add the server with no
`env` block. It must run on Bun to reach the keychain:

```json
{
  "mcpServers": {
    "cloudflare": {
      "command": "bunx",
      "args": ["--bun", "@cloudflare-ai-toolkit/mcp"]
    }
  }
}
```

Under Node (`"command": "npx", "args": ["-y", "@cloudflare-ai-toolkit/mcp"]`),
pass `"env": { "CLOUDFLARE_API_TOKEN": "..." }` instead.

Bun runs a `bunfig.toml` preload from the folder the host starts the server
in. If your host starts servers in the project folder (Claude Code does), use
`bunx` only in projects you trust, or start the server with Bun's
`--no-env-file` and `--config` flags as shown in the
[configuration guide](docs/guides/configuration.md#mcp-server).

## Credentials

Store credentials in the OS keychain (macOS Keychain, Linux Secret Service,
Windows Credential Manager) instead of a plaintext file:

```bash
cloudflare auth set api-token                 # hidden prompt
pbpaste | cloudflare auth set api-token --stdin
cloudflare auth list                          # keychain state + active source, no values
cloudflare auth migrate                       # copy .env credentials into the keychain
```

The keychain is the recommended place. A `.env` in the folder you run from
and exported variables also work; only `./.env` is read, never one in a parent
folder. When several sources hold a value, process env > `./.env` > keychain,
so `op run`, CI, and project `.env` files keep working and win. A
`CLOUDFLARE_BASE_URL` in `.env` other than the default
`https://api.cloudflare.com` is honored only when the credentials come from
that same file. See the
[configuration guide](./docs/guides/configuration.md) and
[security notes](./docs/guides/security.md).

## Environment variables

```
CLOUDFLARE_API_TOKEN     preferred (Bearer auth)
CLOUDFLARE_API_KEY       legacy fallback (Global API Key)
CLOUDFLARE_EMAIL         required when using CLOUDFLARE_API_KEY
CLOUDFLARE_ACCOUNT_ID    default for audit, account Rulesets, Lists, and Worker inventory
CLOUDFLARE_ZONE_ID       default for zone-scoped commands/tools (DNS, cache purge,
                         custom hostnames, `zones get`, `zones vanity-ns`,
                         log-explorer, WAF, zone inventory, and Worker routes)
CLOUDFLARE_BASE_URL      override (default https://api.cloudflare.com)
CLOUDFLARE_KEYCHAIN      0/false/no/off turns the OS keychain off
```

The SDK also reads `.env` in the current working folder (not parent folders),
and looks up credentials neither supplies in the OS keychain. A
`CLOUDFLARE_BASE_URL` from `.env` that is not the default host is refused
unless the credentials come from that same file; export it to use it with a
keychain or exported credential.

## Commands

### Audit logs

`audit logs search` follows pagination to the end of the range. It splits the
range into time windows, queries them in parallel, and retries 429/5xx
responses. Matches stream to stdout as NDJSON (or TSV), so if you stop a long
search with Ctrl-C you keep the rows already printed. Progress goes to stderr.
`purge_cache` events are excluded unless you pass `--include-purge`.

```bash
# When was this hostname created? Custom hostname events carry the product in
# resource.product and leave resource.type empty, so filter with --product.
cloudflare audit logs search --since 2026-03-01 --product custom_hostnames \
  --action create --match www.example.com

# Earliest matching event only
cloudflare audit logs search --since 90d --direction asc --first --product dns_records

# Pick columns; any dot path or alias (time, actor, action, product, uri, ...)
cloudflare audit logs search --since 7d --format tsv --fields time,actor,action,product,uri

# Which products/types/actions exist? Check before filtering
cloudflare audit logs facets --since 7d

# Create/update/delete timeline for one custom hostname, with delete-then-recreate pairs flagged
cloudflare custom-hostnames history www.example.com --zoneId <zone-id>

# One raw API page (pass --cursor yourself)
cloudflare audit logs list --since 2026-02-01T00:00:00Z --before 2026-02-02T00:00:00Z \
  --actorEmail alice@example.com --actionType update
```

The search filter flags map onto the API's server-side filters. Every flag can
repeat: `--product`, `--exclude-product`, `--resource-type`, `--resource-id`,
`--zone`, `--zone-id`, `--actor`, `--actor-id`, `--actor-context`, `--action`,
`--exclude-action`, `--result`, `--method`, `--status`, `--uri`, `--ray-id`.
`--filter field=value` (or `field!=value`) reaches any other API field.
`--match <regex>` and `--where path=value` filter on the client. `--since`
accepts ISO-8601, `YYYY-MM-DD`, or relative times like `7d` and `24h`. Anything
older than the API's 18-month limit is clamped, with a warning.

When a search matches nothing, the CLI samples recent events and suggests the
field you probably meant (for example, `--resource-type custom_hostnames` gets
the hint "did you mean `--product custom_hostnames`?"). It also says when the
range starts before the oldest event the account still holds.

### Zones

Search and filter zones — this is how you turn a domain name into the zone ID
every other zone-scoped command needs. The positional name is an exact match
unless you pass `--operator`.

```bash
cloudflare zones list                                       # every zone
cloudflare zones list myedgewooddental.com                  # exact name
cloudflare zones list dental --operator contains            # partial search
cloudflare zones list --status pending --order name
cloudflare zones list --accountId <account-id> --type full,partial
cloudflare zones get <zone-id>                              # or CLOUDFLARE_ZONE_ID
```

`--operator` accepts Cloudflare's name filter operators: `equal` (default),
`not_equal`, `starts_with`, `ends_with`, `contains`, and the
`*_case_sensitive` variants.

### Zone custom (vanity) nameservers

Zone custom nameservers — ZCNS, historically "vanity nameservers" — serve a
zone from names under the zone itself (`ns1.example.com`) instead of
Cloudflare's assigned pair. Every name must be a subdomain of the zone, and the
zone must be on a Business or Enterprise plan.

```bash
cloudflare zones vanity-ns get                              # or <zone-id>
cloudflare zones vanity-ns set ns1.example.com ns2.example.com
cloudflare zones vanity-ns clear
```

`get` prints the configured names alongside the IPv4/IPv6 glue addresses
Cloudflare assigned to them. `set` and `clear` change authoritative DNS, so both
prompt for confirmation and refuse to run non-interactively without `--yes`;
`set` also checks the names against the zone before spending a request.

Cloudflare only creates the read-only `A`/`AAAA` records — you still have to add
the nameservers and their glue records at your registrar, or DNS lookups for the
domain will fail. See the [zone custom nameservers
docs](https://developers.cloudflare.com/dns/nameservers/custom-nameservers/zone-custom-nameservers/).
Writing requires a `Zone Write` API token.

### DNS records

```bash
cloudflare dns records list <zone-id> --type A --name app.example.com
cloudflare dns records create <zone-id> --type TXT --name pbhsdevelop.com --content 'v=spf1 include:_spf.paubox.com -all' --json
cloudflare dns records update <zone-id> <record-id> --content 203.0.113.10 --proxied true
cloudflare dns records delete <zone-id> <record-id> [<record-id>...] --yes
```

### Custom hostnames (SSL for SaaS)

Inspect certificate and hostname-validation state for Cloudflare for SaaS
custom hostnames, and manage their lifecycle. A hostname only carries
production traffic once both `status` and `ssl.status` are `active`; `get`
calls that out explicitly and prints the outstanding DCV records and
ownership challenges.

```bash
cloudflare custom-hostnames list --zoneId <zone-id>
cloudflare custom-hostnames list --hostname app.example.com
cloudflare custom-hostnames list --ssl false          # hostnames with no certificate
cloudflare custom-hostnames get <custom-hostname-id> --json
cloudflare custom-hostnames create app.example.com --sslMethod http
cloudflare custom-hostnames update <custom-hostname-id> --customOriginServer origin.example.com
cloudflare custom-hostnames delete <custom-hostname-id> --yes
cloudflare custom-hostnames history app.example.com     # audit-log timeline
```

Requires a token with `SSL and Certificates Read` (or Write). `history` also
reads the account audit log, which needs `Account Settings Read` (or Write).

### WAF custom-rule inventory

Read custom rules through the current Rulesets API (`http_request_firewall_custom`).
JSON retains native expressions, enabled state, ordered rules, action parameters,
and source metadata, plus compatibility `filter.expression` and `paused` fields.
Filters and `--page`/`--per-page` apply locally to the full phase entrypoint.

```bash
cloudflare waf rules list --zoneId <zone-id> --action block
cloudflare waf rules get <rule-id>
cloudflare waf rules list --zone-id <zone-id> --action skip --json
```

Reads need an applicable Rulesets product permission, such as `Zone WAF Read`.
`waf rules create|update|delete` target the retired Firewall Rules API. Use
`rulesets rules update` with rule IDs returned by modern WAF reads.

### Update a Rulesets rule

```bash
cloudflare rulesets rules update <rule-id> --scope zone --zone-id <zone-id> \
  --ruleset-id <ruleset-id> --body patch.json --expect-ruleset-version 319 --dry-run --json
```

Set `--scope account` with `--account-id` for account rulesets. The scoped ID
defaults to `CLOUDFLARE_ZONE_ID` or `CLOUDFLARE_ACCOUNT_ID`. Use `--body <file>` or
pipe JSON through `--stdin`. Include every field you want the rule to retain,
including any product-specific parameters. Include `position` only to move it.

The command reads the ruleset first and checks any expected ruleset or rule
version. These checks run before PATCH, so concurrent edits can still occur
between the requests. Output includes the before and after snapshots, one-based
positions, and Cloudflare request rays. With `--dry-run`, Cloudflare validates
the PATCH and returns `after: null` in the CLI output. With `--json`, API
failures include the upstream `errors[]` on stderr and exit nonzero.
Use credentials with applicable read and write permissions, including for dry
runs. [Rulesets rule update](https://developers.cloudflare.com/ruleset-engine/rulesets-api/update-rule/)
and [dry-run validation](https://developers.cloudflare.com/ruleset-engine/rulesets-api/dry-run/).

Generic Rulesets commands are available through the CLI and SDK. The MCP server
has product-specific WAF and redirect tools.

### Configuration inventory

```bash
cloudflare rulesets list --scope zone --zone-id <zone-id> --all --json
cloudflare rulesets list --scope account --account-id <account-id> --all --json
cloudflare rulesets phases get http_request_origin --scope zone --zone-id <zone-id> --json
cloudflare rulesets get <ruleset-id> --scope account --account-id <account-id> --version latest --json
cloudflare lists list --scope account --account-id <account-id> --kind redirect --all --json
cloudflare lists get <list-id> --scope account --account-id <account-id> --json
cloudflare lists items list <list-id> --scope account --account-id <account-id> --all --json
cloudflare zones settings get ssl --zone-id <zone-id> --json
cloudflare waf bot-management get --zone-id <zone-id> --json
cloudflare workers routes list --zone-id <zone-id> --json
cloudflare workers domains list --account-id <account-id> --zone-id <zone-filter> --json
cloudflare workers settings get <assigned-worker> --account-id <account-id> --json
cloudflare workers source get <assigned-worker> --account-id <account-id> --json
cloudflare workers deployments list <assigned-worker> --account-id <account-id> --json
cloudflare workers versions list <assigned-worker> --account-id <account-id> --json
cloudflare workers versions get <assigned-worker> <version-id> --account-id <account-id> --json
cloudflare page-rules list --zone-id <zone-id> --json
cloudflare zones managed-transforms get --zone-id <zone-id> --json
cloudflare zones url-normalization get --zone-id <zone-id> --json
```

Rulesets detail preserves origin Host/SNI/DNS overrides, execute references and
managed-WAF overrides, rate limits, redirects, cache and transform parameters.
Rulesets lists expose cursor continuation; `--all` follows it. Phase absence is
explicit; denied or malformed reads fail. See the [migration inventory
guide](docs/guides/migration-inventory.md) for coverage, permissions, local installation,
and the complete read-only PBHS command set.

Account `lists` commands resolve Bulk Redirect and custom IP-list references.
Metadata supports exact `--name` and `--kind ip|redirect|hostname|asn` filters,
followed by local `--page`/`--per-page` paging. Items preserve IPs/comments and
redirect source/target URLs and behavior flags; item `--search` uses IP prefix,
redirect/hostname substring, or ASN exact matching. Both collections default to
100 results (maximum page size 500). Use `--all` for every matching list or all
remaining item pages; `--cursor` resumes items from `resultInfo.cursors.after`.
`truncated` and stderr diagnostics identify incomplete collections. A missing or
failed read never means an empty list. These readers do not export Cloudflare
Managed Lists or built-in datasets; `redirects` remains the Single Redirect reader.

Worker inspection exposes binding names/types/resource references and source
module hashes, never source or binding values on stdout. `source get` reads
unpinned original content; `versions get` uses the documented Beta API for pinned
modules. Add `--out-dir <new-private-directory>` to either to save sensitive source
locally (0700 directory, 0600 files). Never attach that source to chat or PRs.
For a custom domain, pass its literal `service` and `--environment production`;
other legacy environments are explicitly unsupported. Lists expose `nextPage`
and `truncated`; follow `--page`. Missing bindings/modules remain unavailable.

### Redirect rules

Manage the zone's redirect rules (Rulesets Engine, first match wins). Targets
are either a literal URL or a dynamic rules-language expression.

```bash
cloudflare redirects list --zoneId <zone-id>
cloudflare redirects create \
  --expression 'http.request.uri.path eq "/old"' \
  --targetUrl https://example.com/new --statusCode 301
cloudflare redirects create \
  --expression 'starts_with(http.request.uri.path, "/blog/")' \
  --targetExpression 'concat("https://blog.example.com", http.request.uri.path)' \
  --preserveQueryString true
cloudflare redirects create --expression '...' --targetUrl ... --dryRun   # validate only
cloudflare redirects update <rule-id> --statusCode 302                   # partial; rest kept
cloudflare redirects update <rule-id> --enabled false                    # disable
cloudflare redirects get <rule-id>
cloudflare redirects delete <rule-id> --yes
```

Requires an applicable Rulesets product permission, such as `Dynamic URL Redirects
Read` for inventory or `Dynamic URL Redirects Write` for mutations.

### Cache purge

Destructive purges (`everything`, `prefixes`, `hosts`) prompt for confirmation.
Pass `--yes` to skip the prompt or to run non-interactively (e.g. in CI).

```bash
cloudflare cache purge everything --zoneId <zone-id> --yes
cloudflare cache purge urls https://example.com/a https://example.com/b
cloudflare cache purge tags my-tag
cloudflare cache purge prefixes example.com/assets/ --yes
cloudflare cache purge hosts cdn.example.com --yes
```

### Log Explorer

Run SQL over Cloudflare logs and manage the datasets that feed it. Commands
target the zone when `CLOUDFLARE_ZONE_ID` is set, else the account; pass
`--scope account` (or `--accountId`/`--zoneId`) to override.

```bash
cloudflare log-explorer query --sql "SELECT count() FROM http_requests WHERE EdgeStartTimestamp >= now() - INTERVAL '1' DAY"
cloudflare log-explorer datasets list                        # configured datasets + IDs
cloudflare log-explorer datasets available                   # dataset types you can enable
cloudflare log-explorer datasets enable http_requests
cloudflare log-explorer datasets get <dataset-id>            # field config + filter
cloudflare log-explorer datasets update <dataset-id> --enabled false
cloudflare log-explorer datasets update <dataset-id> --enabled true --fields ClientIP,EdgeResponseStatus
cloudflare log-explorer datasets delete <dataset-id> --yes
```

`get`/`update`/`delete` take the `dataset_id` from `datasets list`; `enable`
takes the dataset name from `datasets available`. Requires a token with
`Logs Read` (queries, listing) and `Logs Edit` (enable/update/delete).

### API token permissions

Ask what the configured token can actually do, instead of inferring it from a
failed write.

```bash
cloudflare tokens verify                              # active? no extra permission needed
cloudflare tokens show                                # name, status, validity window, policy count
cloudflare tokens permissions                         # every permission group, with scope + resources
cloudflare tokens groups --name Rules                 # catalog: resolve a name to its stable ID
```

`--check` turns "can I do X" into a gate:

```bash
cloudflare tokens permissions --check "Zone:Config Rules:Edit"
cloudflare tokens permissions --check "Zone Read" --check "Logs Read" --quiet
```

Exit status follows `grep`: **0** every check granted, **1** at least one
definitively not granted, **2** the question could not be answered. That third
code matters — collapsing it into `1` would tell a script "you lack this
permission" when the truth is "nobody could tell".

A check matches a permission group by its **ID** (stable) or its **name**
(which Cloudflare documents as cosmetic and subject to change). Name matching is
case-insensitive, treats the dashboard's `Edit` as the API's `Write`, and accepts
a leading scope word, so `Zone:Config Rules:Edit`, `Config Rules Write`, and the
group's ID all match the same permission. A query is granted only if it matches
an `allow` and no `deny`.

`tokens verify` works with any token. Everything else here reads the token's own
policies, which requires **User → API Tokens → Read** on the token itself —
without it Cloudflare answers `403` code `9109`, and the CLI says exactly which
permission to add.

### Cloudflare Tunnels

List an account's tunnels and see what is actually connected. `info` accepts a
tunnel ID or name and shows each running `cloudflared` connector with its
version, architecture, and the data centers and origin IP it connects through.
Both read the account from `--accountId` or `CLOUDFLARE_ACCOUNT_ID`.

```bash
cloudflare tunnels list                               # deleted tunnels hidden; --includeDeleted to show
cloudflare tunnels list --status down
cloudflare tunnels info office-gateway
```

Requires a token with `Cloudflare Tunnel Read`.

### Domain registration (Registrar)

Search for domains, check live availability and price, and register them through
the [Registrar API](https://developers.cloudflare.com/registrar/registrar-api/)
(beta). All commands read the account from `--accountId` or `CLOUDFLARE_ACCOUNT_ID`.

```bash
cloudflare registrar search "acme corp" --extensions com,dev   # suggestions (cached data)
cloudflare registrar check acmecorp.com acmecorp.dev            # live availability + price, up to 20
cloudflare registrar register acmecorp.dev --maxPrice 12        # check, show price, type 'yes', buy
cloudflare registrar status acmecorp.dev --wait                 # follow an in-progress registration
cloudflare registrar get acmecorp.dev                           # a registered domain's details
cloudflare registrar list --sort expires --all                  # every registered domain
```

**`register` spends money and cannot be undone.** A successful registration
charges the account's default payment method and is non-refundable. Before it
buys, `register` re-checks availability with the registry, refuses premium or
unavailable domains, refuses if the price is above `--maxPrice`, prints the
price, and asks you to type `yes`. `--yes` skips the prompt and is required when
stdin is not a terminal. Auto-renew stays off unless you pass `--autoRenew`.

Registration uses the account's default registrant contact. If the account has
none, the API answers `No registrant contact provided and no default address
book entry found`. Set one in the dashboard under Domain Registration, or pass
`--contact contact.json` with a single contact (or a `{registrant, administrator,
technical, billing}` map):

```json
{"email": "ada@example.com", "phone": "+1.5555555555",
 "postal_info": {"name": "Ada Lovelace", "organization": "Example Inc",
   "address": {"street": "123 Main St", "city": "Austin", "state": "TX",
               "postal_code": "78701", "country_code": "US"}}}
```

Add `--sandbox` to any command to use Cloudflare's non-billing Registrar sandbox
(`/registrar-sandbox`). It runs the full register-and-poll flow without a charge,
but supports fewer extensions than production (`.dev`, for example, is not
supported there).

Requires a token with Registrar access on the account, plus a billing profile
with a default payment method for real registrations.

## Local development

```bash
bun install
bun run build
bun run dev:cli -- --help
bun run dev:mcp
bun test
```

## Architecture

```
packages/sdk/           types, API client, business logic (foundation)
    ^         ^
    |         |
packages/cli/   packages/mcp/
(Stricli)       (FastMCP)
```

CLI and MCP are thin wrappers over the SDK. REST API changes → update the
SDK → both consumers get the fix.

## Releasing

Releases are automated via [Changesets](https://github.com/changesets/changesets)
and GitHub Actions.

1. Make changes, run `bun changeset` and pick a version bump. Commit the file
   under `.changeset/`.
2. On push to `main`, the `Release` workflow opens a "Version Packages" PR.
3. Merging that PR bumps versions, publishes the three packages to npm via
   `bun publish` (which strips `workspace:` protocol specifiers automatically),
   and creates a GitHub Release.
4. The `Binaries` workflow compiles standalone binaries for Linux/macOS/Windows
   (x64 + arm64) with `bun build --compile` and attaches them to the release.

### One-time repo setup

- Add `NPM_TOKEN` as a repo secret. Use a Classic Automation token (bypasses
  2FA in CI) or a Granular Access Token scoped to `@cloudflare-ai-toolkit` with
  publish permission.
- Ensure the `@cloudflare-ai-toolkit` scope on npm exists and you're an owner.
- The default `GITHUB_TOKEN` handles release creation and asset uploads.

### Trade-off on npm provenance

We publish via `bun publish` (not `npm publish`) because Bun rewrites our
`workspace:` internal-dependency specifiers on publish; npm does not. Today
that means **no npm provenance attestations** on the published tarballs —
[Bun doesn't yet support npm OIDC / sigstore](https://github.com/oven-sh/bun/issues/22423).
The standalone binaries remain the primary distribution path and carry their
own SHA256 verification against the GitHub Release.

DNS record creation requires `--type`, `--name`, and `--content`. Optional flags:
`--ttl <integer>`, `--proxied true|false`, `--comment <text>`, and `--json`.
The command returns the created record including its ID. Quote TXT content with
normal shell quoting to preserve spaces. For an apex record, use the zone name
(e.g. `pbhsdevelop.com`). API failures exit nonzero and report validation messages
or required permissions on stderr.
