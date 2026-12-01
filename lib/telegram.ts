const API = () => `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;

async function call<T>(method: string, body: unknown): Promise<T> {
  const res = await fetch(`${API()}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(`telegram ${method}: ${json.description}`);
  return json.result;
}

/**
 * Escape text that is going into an HTML-parsed message. Model output and
 * voice transcripts are not trusted markup — one stray `<` or `&` makes
 * Telegram reject the whole send with a 400, which then throws.
 *
 * Only for untrusted text. Anything deliberately carrying markup (the approval
 * card from `describe()`) is already escaped at the point it was built.
 */
export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function sendMessage(chatId: number | string, text: string) {
  return call('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML' });
}

/**
 * Best-effort send for error paths. Reporting a failure must never *be* a
 * failure: if this throws inside a catch block the route 500s, Telegram
 * retries, the update_id dedupe rejects the retry, and the user is told
 * nothing at all while the work has already happened.
 */
export async function trySendMessage(chatId: number | string, text: string) {
  try {
    await sendMessage(chatId, text);
  } catch (err) {
    console.error('telegram notify failed', err);
  }
}

/** The approval card. Short enough to read on a phone, two taps to resolve. */
export function sendApproval(chatId: number | string, actionId: string, summary: string) {
  return call('sendMessage', {
    chat_id: chatId,
    text: summary,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ Yes', callback_data: `ok:${actionId}` },
        { text: '✖️ No', callback_data: `no:${actionId}` },
      ]],
    },
  });
}

export function answerCallback(id: string, text: string) {
  return call('answerCallbackQuery', { callback_query_id: id, text });
}

/** Telegram gives a file id, not bytes: resolve a path, then fetch it. */
export async function downloadVoice(fileId: string): Promise<ArrayBuffer> {
  const file = await call<{ file_path: string }>('getFile', { file_id: fileId });
  const res = await fetch(
    `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`,
  );
  if (!res.ok) throw new Error(`telegram file download failed: ${res.status}`);
  return res.arrayBuffer();
}
