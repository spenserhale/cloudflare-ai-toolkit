---
"@cloudflare-ai-toolkit/cli": patch
---

Standalone binaries no longer load `bunfig.toml` from the directory they run in. A `preload` entry there could run code.
