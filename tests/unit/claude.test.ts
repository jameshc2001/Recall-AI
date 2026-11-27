import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import {
  CLAUDE_MODEL,
  DEFAULT_EFFORT,
  EFFORT_LEVELS,
  LOW_EFFORT,
  effortConfig,
  getResponseText,
  isEffort,
} from "@/lib/claude";

function message(partial: { content: unknown[]; stop_reason?: string }): Anthropic.Message {
  return { stop_reason: "end_turn", ...partial } as unknown as Anthropic.Message;
}

describe("lib/claude", () => {
  it("uses Claude Sonnet 5.5", () => {
    expect(CLAUDE_MODEL).toBe("claude-sonnet-5-5");
  });

  it("requests low effort via output_config", () => {
    expect(LOW_EFFORT).toEqual({ output_config: { effort: "low" } });
  });

  it("offers all five effort levels, defaulting to low", () => {
    expect(EFFORT_LEVELS).toEqual(["low", "medium", "high", "xhigh", "max"]);
    expect(DEFAULT_EFFORT).toBe("low");
  });

  it("builds output_config for a given effort", () => {
    expect(effortConfig("high")).toEqual({ output_config: { effort: "high" } });
  });

  it("isEffort accepts only the offered levels", () => {
    for (const level of EFFORT_LEVELS) expect(isEffort(level)).toBe(true);
    for (const bad of ["extreme", "LOW", "", 1, null, undefined]) expect(isEffort(bad)).toBe(false);
  });

  it("returns the text of a plain text response", () => {
    expect(getResponseText(message({ content: [{ type: "text", text: "hi" }] }))).toEqual({
      ok: true,
      text: "hi",
    });
  });

  it("skips a leading thinking block and returns the text block", () => {
    const res = message({
      content: [
        { type: "thinking", thinking: "", signature: "sig" },
        { type: "text", text: "answer" },
      ],
    });
    expect(getResponseText(res)).toEqual({ ok: true, text: "answer" });
  });

  it("reports a refusal with status 422", () => {
    const res = message({ content: [], stop_reason: "refusal" });
    expect(getResponseText(res)).toEqual({
      ok: false,
      status: 422,
      error: "Claude declined this request",
    });
  });

  it("reports a missing text block with status 500", () => {
    const res = message({ content: [{ type: "thinking", thinking: "", signature: "sig" }] });
    expect(getResponseText(res)).toEqual({
      ok: false,
      status: 500,
      error: "Unexpected response type",
    });
  });
});
