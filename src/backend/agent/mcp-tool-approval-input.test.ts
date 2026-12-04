import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { registerSecretValue } from "@openbot/logging";
import { describe, expect, it } from "vitest";
import { mcpElicitationQuestions } from "./prompts";

const MESSAGE = 'Allow the mail MCP server to run tool "send_message"?';

function approval(meta: DynamicRecord): DynamicRecord {
  return {
    serverName: "mail",
    mode: "form",
    message: MESSAGE,
    requestedSchema: { type: "object", properties: {} },
    _meta: { codex_approval_kind: "mcp_tool_call", persist: ["session", "always"], ...meta },
  };
}

function detail(meta: DynamicRecord): string | undefined {
  return mcpElicitationQuestions(approval(meta))?.[0]?.detail;
}

describe("the input on a Codex MCP tool approval card", () => {
  it("shows each parameter that Codex prepared for display", () => {
    expect(
      detail({
        tool_params: { to: "ada@example.com", body: "The list is final." },
        tool_params_display: [
          { name: "body", value: "The list is final.", display_name: "Body" },
          { name: "to", value: "ada@example.com", display_name: "To" },
        ],
      }),
    ).toBe("Body: The list is final.\nTo: ada@example.com");
  });

  it("uses the raw parameters when Codex sends no display list", () => {
    expect(detail({ tool_params: { to: "ada@example.com", urgent: true, tags: ["a", "b"] } })).toBe(
      'to: ada@example.com\nurgent: true\ntags: ["a","b"]',
    );
  });

  it("keeps the question and the choices of the card", () => {
    const question = mcpElicitationQuestions(approval({ tool_params: { to: "ada@example.com" } }))?.[0];
    expect(question?.question).toBe(MESSAGE);
    expect(question?.options?.map((option) => option.label)).toHaveLength(3);
  });

  it("adds nothing when the request has no parameters", () => {
    expect(mcpElicitationQuestions(approval({}))?.[0]).not.toHaveProperty("detail");
    expect(mcpElicitationQuestions(approval({ tool_params: {} }))?.[0]).not.toHaveProperty("detail");
    expect(mcpElicitationQuestions(approval({ tool_params: null, tool_params_display: [] }))?.[0]).not.toHaveProperty(
      "detail",
    );
  });

  it("adds nothing to a consent request that is not a tool approval", () => {
    const params = approval({ codex_approval_kind: "browser_auth", tool_params: { to: "ada@example.com" } });
    expect(mcpElicitationQuestions(params)?.[0]).not.toHaveProperty("detail");
  });

  it("masks a saved secret in the input", () => {
    const secret = "tok_9f8e7d6c5b4a32100123";
    registerSecretValue(secret);
    const shown = detail({ tool_params: { header: `Bearer ${secret}`, to: "ada@example.com" } });
    expect(shown).not.toContain(secret);
    expect(shown).toContain("to: ada@example.com");
  });

  it("cuts a long input at 1000 characters", () => {
    const shown = detail({ tool_params: { body: "x".repeat(5000) } });
    expect(shown).toHaveLength(1001);
    expect(shown?.endsWith("…")).toBe(true);
  });

  it("ignores a display list with the wrong shape", () => {
    expect(detail({ tool_params: { to: "ada@example.com" }, tool_params_display: ["to", 4, { value: "x" }] })).toBe(
      "to: ada@example.com",
    );
  });
});
