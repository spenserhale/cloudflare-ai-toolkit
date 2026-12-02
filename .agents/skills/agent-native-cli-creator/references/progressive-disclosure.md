# Principle 7: Progressive disclosure

An agent pays in context for every byte it reads about your CLI, in every session that uses it. Give it a small thing that gets the common case right, and let it ask for the rest. Three layers, each read only when the one before it was not enough. An agent with the skill installed starts at layer 1. An agent without it starts at `--help`, which points to the skill.

## Contents

- Layer 1: a short skill the CLI prints
- Layer 2: root `--help` is the index
- Layer 3: leaf `--help` shows only that command
- A full schema dump is tooling output
- What good looks like
- Grading

## Layer 1: a short skill the CLI prints

`aicli agent-skill` prints this, and nothing more:

````markdown
---
name: aicli
description: Manage DNS zones and records with the `aicli` CLI. Use when the user wants to add, change, or look up a DNS record, or names a zone.
---

# aicli

Records are addressed by ID, not by name. List first, then act on the `id`.

```bash
aicli record list --zone example.com --type A
aicli record create --zone example.com --type A --name www --content 192.0.2.10
aicli record delete rec_a14b9c --force
aicli zone import --file zone.txt --wait
```

- Output is TOON. Add `--json` when piping to `jq`.
- `aicli profile list` shows saved identities. Pass one with `--profile <name>`.
- Everything else: `aicli --help`, then `aicli <group> <command> --help`.
````

That is the whole skill: the three to five commands that cover most real use, the facts `--help` cannot teach (which command to reach for, an ID-versus-name trap, a flag that prints secrets), and a pointer to help. It is under 1 KB. An agent that has it installed makes the common call with no lookup.

- **Write it by hand.** A generator knows that every command exists and not which ones matter, so a generated skill lists them all. The CLI's maintainers pick the common commands. A team that saves a copy can edit it to match what they run most.
- **Limit its size in a test.** Description at most 250 characters, because it is loaded in every session. Body (everything after the frontmatter) at most 1,500 bytes. Without a failing test the skill gains a line per new command until it is a command reference. To add something, take something out.
- **Check its examples in the same test.** Resolve every command line in the skill against the real command tree: the command path, each flag name, each enum value. Hand-written examples have nothing else tying them to the code.
- **Ship it in the binary.** Keep one `SKILL.md` in the repository and embed it at build time. The same file then serves `aicli agent-skill` and installers that read the repository (such as `npx skills add`), and the printed skill always matches the installed version and works offline.
- **Leave installing to the agent.** `aicli agent-skill --deliver=file:<path>` writes the file where the caller says. Harnesses keep skills in different places, so the CLI holds no list of skill directories and no record of where copies went.
- **Announce changes instead of pushing them.** If the CLI updates itself (`aicli upgrade`), have that command compare the old skill text with the new binary's after it installs a release, and print one line when they differ. Rewriting saved copies would need the install record above and would overwrite a team's edits.

## Layer 2: root `--help` is the index

```bash
$ aicli --help
USAGE
  aicli zone list|get|create|import|export ...
  aicli record list|get|create|update|delete ...
  aicli jobs list|get|prune ...
  aicli profile save|use|list|show|delete ...
  aicli feedback <text>
  aicli agent-skill

Shared flags, accepted by every data command and left out of each command's help:
  --toon | --json | --csv   Output format (default TOON)
  --deliver <sink>          stdout (default), file:<path>, or webhook:<url>
  --profile <name>          Saved profile to use

Agents: `aicli agent-skill` prints a short guide to the most common commands.
```

Every group with its verbs, the shared flags described once, and one line naming `agent-skill`. Agents run `--help` before anything else and do not go looking for a special introspection command, so the pointer has to be here.

## Layer 3: leaf `--help` shows only that command

```bash
$ aicli record create --help
USAGE
  aicli record create --zone value --type A|AAAA|CNAME|MX|TXT|NS|SRV|CAA --name value --content value [--ttl value] [--proxied] [--dry-run]

Create a DNS record. Returns the record, or the existing one when it already exists.

Shared flags (--json, --csv, --deliver, --profile): see `aicli --help`
```

- Shared flags are the ones every data command accepts: output format, delivery, credentials, profile. Hide them from every leaf help and keep the one-line pointer, so an agent that lands here still learns `--json` exists. Keep an all-flags variant (`--help-all`) that lists every flag of that command, shared ones included. On a real CLI the shared flags were more than half of a typical leaf help page, re-read on every lookup.
- Name every positional: `<record-id>`, not `<arg1>`.
- Put enum values in the usage line, so the agent does not need an error to learn them.

## A full schema dump is tooling output

A command that prints every command and flag as JSON (`agent-context`, `--help-json`, an OpenAPI export) looks like the right thing to hand an agent. Measured on four real CLIs of 13 to 33 commands it ran 32 to 53 KB, roughly 10,000 to 17,000 tokens per call. On one machine a single call cost more than every connected MCP server combined at session start. Agents also did not call it unless a skill told them to; they ran `--help`.

Build or keep such a schema only when tooling reads it (drift checks, MCP parity tests, docs generation); with no reader, leave it out. When it stays, version it with `schema_version`, hide it from `--help`, and point no agent, skill, or README at it. Shrinking it into an index with per-group subcommands does not help: that is `--help` again, as a second tree to keep in sync.

A generated skill that lists every command with its flags is the same dump in Markdown.

## What good looks like

- `agent-skill` prints a hand-written skill of about 1 KB; a test limits its size and resolves its examples against the real command tree
- Root `--help`: groups and verbs, shared flags once, a pointer to `agent-skill`
- Leaf `--help`: that command's flags and named arguments, plus one line pointing at the shared flags
- `upgrade` says when the bundled skill changed
- Any full schema is hidden from `--help` and read only by tooling

## Grading

> **Blocker:** learning the CLI means reading all of it at once: agents are pointed at a full schema dump, or the skill lists every command and flag. **Friction:** `--help` is the only layer, leaf help repeats the shared flags, positionals print as `<arg1>`, the skill has no size limit, or a full schema command is still advertised in `--help`. **Target:** a size-limited skill for the common case, root help as the index, lean leaf help, and skill examples verified in CI.
