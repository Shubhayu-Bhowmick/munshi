import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, messages, pollState, telegramLinks, users } from '@/db';
import { gmail } from '@/lib/google';
import { escapeHtml, sendApproval, sendMessage } from '@/lib/telegram';
import { run } from '@/agent/run';

export const maxDuration = 300;

/**
 * Hit by GitHub Actions on a schedule — Vercel Hobby cron only fires once a
 * day, which is useless for this.
 */
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('forbidden', { status: 403 });
  }

  const all = await db.select().from(users);
  const report: Record<string, number> = {};

  for (const user of all) {
    if (!user.googleRefreshToken) continue;
    try {
      report[user.email] = await pollOne(user.id, user.googleRefreshToken);
    } catch (err) {
      console.error(`poll failed for ${user.email}`, err);
      report[user.email] = -1;
    }
  }

  return Response.json({ ok: true, report });
}

async function pollOne(userId: string, token: string): Promise<number> {
  const [link] = await db.select().from(telegramLinks).where(eq(telegramLinks.userId, userId));
  if (!link) return 0; // nowhere to send the approval card

  const api = gmail(token);
  const list = await api.users.messages.list({
    userId: 'me',
    q: 'is:unread -category:promotions -category:social newer_than:1d',
    maxResults: 5,
  });

  let handled = 0;

  for (const ref of list.data.messages ?? []) {
    const full = await api.users.messages.get({ userId: 'me', id: ref.id!, format: 'full' });
    const headers = full.data.payload?.headers ?? [];
    const header = (n: string) =>
      headers.find((h) => h.name?.toLowerCase() === n)?.value ?? '';

    const messageId = randomUUID();
    const inserted = await db.insert(messages).values({
      id: messageId,
      userId,
      source: 'gmail',
      externalId: ref.id!,
      threadKey: full.data.threadId ?? null,
      bodyText: full.data.snippet ?? '',
      raw: { from: header('from'), subject: header('subject') },
    }).onConflictDoNothing().returning();

    if (!inserted.length) continue; // already seen on an earlier run

    const result = await run(
      userId,
      messageId,
      [
        'A new email arrived.',
        `From: ${header('from')}`,
        `Subject: ${header('subject')}`,
        '',
        full.data.snippet ?? '',
        '',
        'If it needs a reply, draft one. If it does not, reply with exactly "no action".',
      ].join('\n'),
    );

    if (result.kind === 'awaiting_approval') {
      for (const a of result.actions) await sendApproval(link.chatId, a.actionId, a.summary);
    } else if (!/^no action/i.test(result.text.trim())) {
      await sendMessage(link.chatId, escapeHtml(result.text));
    }
    handled++;
  }

  await db.insert(pollState)
    .values({ userId, lastRunAt: new Date() })
    .onConflictDoUpdate({ target: pollState.userId, set: { lastRunAt: new Date() } });

  return handled;
}
