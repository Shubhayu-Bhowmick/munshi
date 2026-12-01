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

export function sendMessage(chatId: number | string, text: string) {
  return call('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML' });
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
