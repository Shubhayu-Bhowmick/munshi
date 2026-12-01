/**
 * Point Telegram at your deployment. Run after the first deploy:
 *   npx tsx --env-file=.env scripts/set-webhook.ts https://munshi.vercel.app
 */
const url = process.argv[2];
if (!url) throw new Error('usage: tsx scripts/set-webhook.ts <https url>');

const res = await fetch(
  `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/setWebhook`,
  {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: `${url}/api/telegram`,
      secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ['message', 'callback_query'],
    }),
  },
);
console.log(await res.json());

export {};
