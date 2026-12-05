import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// The route streams (messages.stream(...).finalMessage()); mockCreate receives the
// request params and resolves to the final message, like messages.create would.
const mockCreate = vi.fn();
vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: function Anthropic() {
      return {
        messages: {
          stream: (params: unknown) => ({ finalMessage: () => mockCreate(params) }),
        },
      };
    },
  };
});

async function makeRequest(body: unknown) {
  const { POST } = await import("@/app/api/chat/route");
  const req = new NextRequest("http://localhost/api/chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
  return POST(req);
}

describe("POST /api/chat — count validation", () => {
  beforeEach(() => {
    vi.resetModules();
    mockCreate.mockReset();
  });

  it("rejects count above 200", async () => {
    const res = await makeRequest({ description: "test topic", count: 201 });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/200/);
  });

  it("accepts count of 200", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "text", text: 'Here is your deck!\n```json\n{"title":"T","topic":"T","cards":[]}\n```' }],
    });
    const res = await makeRequest({ description: "test topic", count: 200 });
    expect(res.status).toBe(200);
  });

  it("accepts count of 120", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "text", text: 'Here is your deck!\n```json\n{"title":"T","topic":"T","cards":[]}\n```' }],
    });
    const res = await makeRequest({ description: "test topic", count: 120 });
    expect(res.status).toBe(200);
  });

  it("rejects count of 0", async () => {
    const res = await makeRequest({ description: "test topic", count: 0 });
    expect(res.status).toBe(400);
  });

  it("rejects count of 51 — was previously the boundary, should now pass", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "text", text: 'Here is your deck!\n```json\n{"title":"T","topic":"T","cards":[]}\n```' }],
    });
    const res = await makeRequest({ description: "test topic", count: 51 });
    expect(res.status).toBe(200);
  });
});

describe("POST /api/chat — Claude request and response", () => {
  beforeEach(() => {
    vi.resetModules();
    mockCreate.mockReset();
  });

  it("calls claude-sonnet-5-5 at low effort when no effort is given", async () => {
    mockCreate.mockResolvedValue({ content: [{ type: "text", text: "deck" }] });
    await makeRequest({ description: "test topic", count: 10 });
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.model).toBe("claude-sonnet-5-5");
    expect(callArgs.output_config).toEqual({ effort: "low" });
  });

  it("tells Claude that line breaks render on cards and when to use them", async () => {
    mockCreate.mockResolvedValue({ content: [{ type: "text", text: "deck" }] });
    await makeRequest({ description: "test topic", count: 10 });
    const system: string = mockCreate.mock.calls[0][0].system;
    expect(system).toContain("Line breaks ARE rendered");
    expect(system).toContain("\\n inside the JSON strings");
    expect(system).toContain("Markdown, LaTeX and HTML are NOT rendered");
  });

  it.each(["low", "medium", "high", "xhigh", "max"])("passes effort %s through to Claude", async (effort) => {
    mockCreate.mockResolvedValue({ content: [{ type: "text", text: "deck" }] });
    const res = await makeRequest({ description: "test topic", count: 10, effort });
    expect(res.status).toBe(200);
    expect(mockCreate.mock.calls[0][0].output_config).toEqual({ effort });
  });

  it("rejects an unknown effort without calling Claude", async () => {
    const res = await makeRequest({ description: "test topic", count: 10, effort: "extreme" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/effort/);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("allows up to 64K output tokens so high-effort thinking doesn't truncate big decks", async () => {
    mockCreate.mockResolvedValue({ content: [{ type: "text", text: "deck" }] });
    await makeRequest({ description: "test topic", count: 200, effort: "max" });
    expect(mockCreate.mock.calls[0][0].max_tokens).toBe(64000);
  });

  it("returns a clear error when the response hits max_tokens", async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: "text", text: 'Here is your deck!\n```json\n{"title":"T","cards":[' }],
      stop_reason: "max_tokens",
    });
    const res = await makeRequest({ description: "test topic", count: 200 });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/fewer cards or a lower effort/);
  });

  it("returns 500 when the stream fails", async () => {
    mockCreate.mockRejectedValue(new Error("connection reset"));
    const res = await makeRequest({ description: "test topic", count: 10 });
    expect(res.status).toBe(500);
  });

  it("returns the text block when the response starts with a thinking block", async () => {
    mockCreate.mockResolvedValue({
      content: [
        { type: "thinking", thinking: "", signature: "sig" },
        { type: "text", text: "deck text" },
      ],
    });
    const res = await makeRequest({ description: "test topic", count: 10 });
    expect(res.status).toBe(200);
    expect((await res.json()).content).toBe("deck text");
  });

  it("returns 422 when Claude refuses", async () => {
    mockCreate.mockResolvedValue({ content: [], stop_reason: "refusal" });
    const res = await makeRequest({ description: "test topic", count: 10 });
    expect(res.status).toBe(422);
  });
});
