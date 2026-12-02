import { buildCommand } from "@stricli/core";
import { CloudflareClient, loadConfig } from "@cloudflare-ai-toolkit/sdk";
import { errorExitCode } from "../lib/exit.js";

export const deleteCommand = buildCommand({
  docs: {
    brief: "Delete a resource by ID",
  },
  parameters: {
    positional: {
      kind: "tuple",
      parameters: [
        {
          brief: "Resource ID",
          parse: String,
        },
      ],
    },
  },
  async func(this: void, _flags: {}, id: string) {
    const config = await loadConfig();
    const client = new CloudflareClient(config);

    try {
      await client.deleteResource(id);
      console.log(`Deleted resource: ${id}`);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : err}`);
      process.exit(errorExitCode(err));
    }
  },
});
