import type Anthropic from "@anthropic-ai/sdk";

/** Single source of truth for the Claude model used by every API route. */
export const CLAUDE_MODEL = "claude-sonnet-5-5";

/**
 * Effort levels the user can pick for deck generation, lowest to highest.
 * The higher levels think a lot, so `/api/chat` streams with a large `max_tokens`.
 */
export const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORT_LEVELS)[number];
export const DEFAULT_EFFORT: Effort = "low";

export function isEffort(value: unknown): value is Effort {
  return typeof value === "string" && (EFFORT_LEVELS as readonly string[]).includes(value);
}

/**
 * Request fields for the given effort level, to spread into `messages.create`.
 * Cast because the pinned SDK (0.39) predates `output_config` in its typings —
 * the SDK forwards the field unchanged. Remove the cast after upgrading the SDK.
 */
export function effortConfig(effort: Effort): Record<string, unknown> {
  return { output_config: { effort } };
}

/**
 * Low effort suits these short generation/classification tasks: the model skips
 * thinking on most requests, keeping latency and token spend down.
 */
export const LOW_EFFORT = effortConfig("low");

/**
 * Formatting rules for card question/answer text, shared by the deck-generation
 * and expand-deck prompts. FlashCard renders plain text with `whitespace-pre-line`,
 * so newlines show but Markdown/LaTeX don't. Without this, Claude crams lists and
 * steps onto one line because nothing tells it line breaks render.
 */
export const CARD_TEXT_FORMATTING = `Card text formatting:
- Questions and answers are shown as plain text. Markdown, LaTeX and HTML are NOT rendered, so don't use them (no **bold**, no backticks, no $...$).
- Line breaks ARE rendered. Write them as \\n inside the JSON strings.
- Use line breaks whenever the content has structure: lists of items, ordered steps, multi-part answers, short definitions with an example, or code (one statement per line). For lists, put each item on its own line, starting with "- " or "1. ".
- Keep a simple one-fact answer on a single line. Don't add line breaks just for the sake of it.`;

export type ClaudeTextResult =
  | { ok: true; text: string }
  | { ok: false; status: number; error: string };

/**
 * Extracts the text reply from a Claude response.
 * Sonnet 5.5 thinks by default, so a response can begin with a `thinking` block —
 * find the text block by type rather than reading `content[0]`.
 */
export function getResponseText(response: Anthropic.Message): ClaudeTextResult {
  // "refusal" is not in the 0.39 SDK's stop_reason union, hence the widening cast.
  if ((response.stop_reason as string | null) === "refusal") {
    return { ok: false, status: 422, error: "Claude declined this request" };
  }
  const textBlock = response.content.find(
    (block): block is Anthropic.TextBlock => block.type === "text",
  );
  if (!textBlock) {
    return { ok: false, status: 500, error: "Unexpected response type" };
  }
  return { ok: true, text: textBlock.text };
}
