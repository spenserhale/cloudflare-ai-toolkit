import { describe, expect, it } from "vitest";
import { CloudflareClient, CloudflareConfigError, CloudflareError } from "@cloudflare-ai-toolkit/sdk";
import { errorExitCode } from "./exit.js";

function thrownBy(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  throw new Error("expected the action to throw");
}

describe("errorExitCode", () => {
  it("exits 3 for a CloudflareConfigError", () => {
    expect(errorExitCode(new CloudflareConfigError("bad .env"))).toBe(3);
  });

  it("exits 3 when the client rejects missing credentials", () => {
    const error = thrownBy(() => new CloudflareClient({ auth: { type: "apiToken", token: "" }, baseUrl: "https://api.cloudflare.com" }));
    expect(errorExitCode(error)).toBe(3);
  });

  it("exits 1 for API and other failures", () => {
    expect(errorExitCode(new CloudflareError("not found", "NOT_FOUND", 404))).toBe(1);
    const responseShape = Object.assign(new Error("invalid response"), {
      name: "ZodError",
      issues: [{ path: ["result", 0, "id"] }],
    });
    expect(errorExitCode(responseShape)).toBe(1);
    expect(errorExitCode(new Error("boom"))).toBe(1);
  });
});
