import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, messages, telegramLinks, updates, users } from '@/db';
import { answerCallback, downloadVoice, sendApproval, sendMessage } from '@/lib/telegram';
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
    if (chatId) await sendMessage(chatId, `Something broke: ${(err as Error).message}`);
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
  await sendMessage(chatId, reply);
}

async function handleMessage(msg: {
  message_id: number;
  chat: { id: number };
  text?: string;
  voice?: { file_id: string };
  audio?: { file_id: string };
}) {
  const chatId = msg.chat.id;

  // /link CODE — binds this chat to an account.
  if (msg.text?.startsWith('/link ')) return handleLink(chatId, msg.text.slice(6).trim());

  const userId = await userFor(chatId);
  if (!userId) {
    await sendMessage(chatId, 'Not linked yet. Send <code>/link YOUR-EMAIL</code> to get started.');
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
    await sendMessage(chatId, `🎙 <i>${original}</i>`);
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

  if (result.kind === 'reply') await sendMessage(chatId, result.text);
  else await sendApproval(chatId, result.actionId, result.summary);
}

/** v1 link flow: match on email. Replace with a one-time code once the dashboard exists. */
async function handleLink(chatId: number, email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
  if (!user) {
    await sendMessage(chatId, 'No account with that email.');
    return;
  }
  await db.insert(telegramLinks)
    .values({ chatId: String(chatId), userId: user.id })
    .onConflictDoUpdate({ target: telegramLinks.chatId, set: { userId: user.id } });
  await sendMessage(chatId, `Linked. Send me a voice note.`);
}
