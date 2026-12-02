import { isConfigurationError } from "@cloudflare-ai-toolkit/sdk";

/** Exit code for a failed command: 3 for a local configuration problem, 1 otherwise. */
export function errorExitCode(error: unknown): number {
  return isConfigurationError(error) ? 3 : 1;
}
