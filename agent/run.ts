import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { complete, type Turn } from '@/lib/llm';
import { db, contacts, preferences, pendingActions, users } from '@/db';
import { describe, execute, NEEDS_APPROVAL, tools } from './tools';

const MAX_STEPS = 6;

async function googleToken(userId: string): Promise<string> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user?.googleRefreshToken) throw new Error('Google is not connected yet.');
  return user.googleRefreshToken;
}

async function systemPrompt(userId: string) {
  const [roster, prefs] = await Promise.all([
    db.select().from(contacts).where(eq(contacts.userId, userId)),
    db.select().from(preferences).where(eq(preferences.userId, userId)),
  ]);

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  return [
    'You are Munshi, a chief of staff for a small business owner in India.',
    `Today is ${today}. All times are IST (+05:30).`,
    '',
    'Rules:',
    '- Call check_availability before proposing or creating any calendar slot.',
    '- Resolve people against the contacts below. If a name does not resolve, ask — never guess an email address.',
    '- Draft in the language the user wrote in. Hinglish in, Hinglish out.',
    '- Be brief. This is read on a phone.',
    '',
    'Contacts:',
    roster.length
      ? roster.map((c) =>
          `- ${c.displayName}${c.aliases.length ? ` (also: ${c.aliases.join(', ')})` : ''}${c.email ? ` <${c.email}>` : ''}`,
        ).join('\n')
      : '(none yet — ask the user who people are)',
    '',
    'Standing instructions from the user:',
    prefs.length ? prefs.map((p) => `- ${p.text}`).join('\n') : '(none)',
  ].join('\n');
}

export type PendingCard = { actionId: string; summary: string };

export type AgentResult =
  | { kind: 'reply'; text: string }
  // Plural: the model can emit several gated calls in one turn (parallel tool
  // use is on by default). Keeping only the first silently dropped the rest.
  | { kind: 'awaiting_approval'; actions: PendingCard[] };

/**
 * Runs until the model either answers or reaches for something that needs
 * approval. On approval it stops and writes a pending_actions row — that row
 * is the checkpoint, so this function can die here and resume later.
 */
export async function run(
  userId: string,
  messageId: string,
  userText: string,
): Promise<AgentResult> {
  const system = await systemPrompt(userId);
  const history: Turn[] = [{ role: 'user', content: userText }];

  for (let step = 0; step < MAX_STEPS; step++) {
    const { text, toolCalls, usage } = await complete({ system, messages: history, tools });

    // Rule 6 check. cacheRead staying 0 across turns means the prompt never
    // cached and the input bill is ~10x — see the note on Usage.
    console.log(
      `[llm] step=${step} in=${usage.input} out=${usage.output} ` +
        `cacheRead=${usage.cacheRead} cacheWrite=${usage.cacheWrite}`,
    );

    if (!toolCalls.length) return { kind: 'reply', text: text || 'Done.' };

    const gated = toolCalls.filter((c) => NEEDS_APPROVAL.has(c.name));
    if (gated.length) {
      const rows = gated.map((c) => ({
        id: randomUUID(),
        userId,
        messageId,
        tool: c.name,
        args: c.args,
        summary: describe(c.name, c.args),
      }));
      await db.insert(pendingActions).values(rows);
      return {
        kind: 'awaiting_approval',
        actions: rows.map((r) => ({ actionId: r.id, summary: r.summary })),
      };
    }

    // Read-only tools run inline and feed back into the loop.
    history.push({
      role: 'assistant',
      content: toolCalls.map((c) => ({
        type: 'tool_use' as const,
        id: c.id,
        name: c.name,
        input: c.args,
      })),
    });

    const token = await googleToken(userId);
    const results = await Promise.all(
      toolCalls.map(async (c) => {
        try {
          return { id: c.id, content: JSON.stringify(await execute(token, c.name, c.args)) };
        } catch (err) {
          return { id: c.id, content: `error: ${(err as Error).message}`, isError: true };
        }
      }),
    );

    history.push({
      role: 'user',
      content: results.map((r) => ({
        type: 'tool_result' as const,
        tool_use_id: r.id,
        content: r.content,
        ...(r.isError ? { is_error: true } : {}),
      })),
    });
  }

  return { kind: 'reply', text: 'I got stuck on that one — try rephrasing?' };
}

/** The resume point. Called when the user taps yes on an approval card. */
export async function approve(userId: string, actionId: string): Promise<string> {
  // Atomic claim. A plain read-then-execute races: Telegram retries, and a
  // double-tap on Yes arrives as two *different* update_ids, so the webhook's
  // dedupe does not cover it. Both callers would read 'pending' and both would
  // send the email. Only the writer that flips the row out of 'pending' here
  // is allowed to execute it.
  const [action] = await db
    .update(pendingActions)
    .set({ status: 'approved' })
    .where(
      and(
        eq(pendingActions.id, actionId),
        eq(pendingActions.userId, userId),
        eq(pendingActions.status, 'pending'),
      ),
    )
    .returning();

  if (!action) {
    const [existing] = await db
      .select()
      .from(pendingActions)
      .where(and(eq(pendingActions.id, actionId), eq(pendingActions.userId, userId)));
    return existing ? `Already ${existing.status}.` : 'That request expired.';
  }

  try {
    const token = await googleToken(userId);
    const result = await execute(token, action.tool, action.args);
    await db.update(pendingActions)
      .set({ status: 'executed', result: result as object, resolvedAt: new Date() })
      .where(eq(pendingActions.id, actionId));
    return '✅ Done.';
  } catch (err) {
    await db.update(pendingActions)
      .set({ status: 'failed', result: { error: (err as Error).message }, resolvedAt: new Date() })
      .where(eq(pendingActions.id, actionId));
    return `❌ Failed: ${(err as Error).message}`;
  }
}

export async function reject(userId: string, actionId: string): Promise<string> {
  await db.update(pendingActions)
    .set({ status: 'rejected', resolvedAt: new Date() })
    .where(and(eq(pendingActions.id, actionId), eq(pendingActions.userId, userId)));
  return 'Dropped it.';
}
