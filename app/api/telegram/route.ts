import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, linkCodes, messages, telegramLinks, updates } from '@/db';
import { answerCallback, downloadVoice, escapeHtml, sendApproval, sendMessage, trySendMessage } from '@/lib/telegram';
import { transcribe } from '@/lib/sarvam';
import { approve, reject, run } from '@/agent/run';

export const maxDuration = 300;

export async function POST(req: Request) {
  // Telegram echoes this header back. Without it, anyone who finds the URL
  // can drive the bot.
  if (req.headers.get('x-telegram-bot-api-secret-token') !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response('forbidden', { status: 403 });
  }

  const update = await req.json();

  // Rule 2: dedupe before any work. Telegram retries when we are slow, and a
  // retry must not book the same meeting twice.
  const claimed = await db
    .insert(updates)
    .values({ updateId: update.update_id })
    .onConflictDoNothing()
    .returning();
  if (!claimed.length) return Response.json({ ok: true, duplicate: true });

  try {
    if (update.callback_query) await handleApproval(update.callback_query);
    else if (update.message) await handleMessage(update.message);
  } catch (err) {
    console.error('telegram handler failed', err);
    const chatId = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;
    if (chatId) await trySendMessage(chatId, escapeHtml(`Something broke: ${(err as Error).message}`));
  }

  return Response.json({ ok: true });
}

async function userFor(chatId: number | string): Promise<string | null> {
  const [link] = await db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.chatId, String(chatId)));
  return link?.userId ?? null;
}

async function handleApproval(q: {
  id: string;
  data: string;
  message: { chat: { id: number } };
}) {
  const chatId = q.message.chat.id;
  const userId = await userFor(chatId);
  if (!userId) return answerCallback(q.id, 'Not linked.');

  const [verb, actionId] = String(q.data).split(':');
  const reply = verb === 'ok' ? await approve(userId, actionId) : await reject(userId, actionId);

  await answerCallback(q.id, reply);
  // `reply` can carry a raw error message from the tool — escape it.
  await sendMessage(chatId, escapeHtml(reply));
}

async function handleMessage(msg: {
  message_id: number;
  chat: { id: number };
  text?: string;
  voice?: { file_id: string };
  audio?: { file_id: string };
}) {
  const chatId = msg.chat.id;

  // /link CODE — binds this chat to an account. Code comes from the dashboard.
  if (msg.text?.startsWith('/link ')) return handleLink(chatId, msg.text.slice(6).trim());
  if (msg.text === '/start') {
    await sendMessage(chatId, 'Hi. Open your Munshi dashboard, generate a link code, and send it here as <code>/link CODE</code>.');
    return;
  }

  const userId = await userFor(chatId);
  if (!userId) {
    await sendMessage(chatId, 'Not linked yet. Generate a code in your dashboard and send <code>/link CODE</code>.');
    return;
  }

  let text = msg.text ?? '';
  let original: string | null = null;
  let lang: string | null = null;

  const voice = msg.voice ?? msg.audio;
  if (voice) {
    const out = await transcribe(await downloadVoice(voice.file_id));
    // Rule 5: reason over the English, draft in the original.
    text = out.english;
    original = out.original;
    lang = out.lang;
    await sendMessage(chatId, `🎙 <i>${escapeHtml(original)}</i>`);
  }

  if (!text.trim()) return;

  const messageId = randomUUID();
  await db.insert(messages).values({
    id: messageId,
    userId,
    source: 'telegram',
    externalId: String(msg.message_id),
    bodyText: text,
    bodyOriginal: original,
    lang,
    raw: msg,
  }).onConflictDoNothing();

  const result = await run(
    userId,
    messageId,
    original ? `${text}\n\n(said in ${lang}: ${original})` : text,
  );

  if (result.kind === 'reply') await sendMessage(chatId, escapeHtml(result.text));
  else for (const a of result.actions) await sendApproval(chatId, a.actionId, a.summary);
}

/** Binds this chat to an account using a one-time code from the dashboard. */
async function handleLink(chatId: number, code: string) {
  const [row] = await db
    .select()
    .from(linkCodes)
    .where(eq(linkCodes.code, code.toUpperCase()));

  if (!row) {
    await sendMessage(chatId, 'That code is not valid. Generate a fresh one in your dashboard.');
    return;
  }

  await db.insert(telegramLinks)
    .values({ chatId: String(chatId), userId: row.userId })
    .onConflictDoUpdate({ target: telegramLinks.chatId, set: { userId: row.userId } });

  // One-time: burn it so a leaked code cannot be reused.
  await db.delete(linkCodes).where(eq(linkCodes.code, row.code));

  await sendMessage(chatId, 'Linked. Send me a voice note.');
}
