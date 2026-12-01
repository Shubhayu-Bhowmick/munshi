import Anthropic from '@anthropic-ai/sdk';

/**
 * Every LLM call goes through here. Model pricing moves fast — Sarvam's own
 * LLM went up 7x overnight in August 2026 — so swapping providers should be
 * one file, not a refactor.
 */
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = process.env.LLM_MODEL ?? 'claude-haiku-5-5';

export type Tool = {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
};

export type ToolCall = { id: string; name: string; args: Record<string, unknown> };
export type Turn = Anthropic.MessageParam;

export async function complete(opts: {
  system: string;
  messages: Turn[];
  tools?: Tool[];
  maxTokens?: number;
}): Promise<{ text: string; toolCalls: ToolCall[] }> {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 1024,
    // Cached: the system prompt carries the contact list and preferences, and
    // re-billing those every turn is where the input token bill comes from.
    system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
    messages: opts.messages,
    ...(opts.tools?.length ? { tools: opts.tools as Anthropic.Tool[] } : {}),
  });

  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();

  const toolCalls = res.content
    .filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
    .map((b) => ({ id: b.id, name: b.name, args: (b.input ?? {}) as Record<string, unknown> }));

  return { text, toolCalls };
}
