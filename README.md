# Munshi

Voice notes in Hinglish, work done. An AI chief of staff for Indian SMEs that
asks before it acts.

## How it works

1. You send a voice note on Telegram.
2. Sarvam transcribes it twice — as spoken, and translated to English. The agent
   reasons over the English (Indic script costs more tokens) and drafts in your
   own language.
3. It checks your calendar, resolves names against your contacts, decides what
   to do.
4. Anything that leaves the building **stops** and sends you a card with Yes/No.
5. You tap yes. It executes.

Step 4 is the product. The pending action is a database row, so the function can
restart and you can reply an hour later.

## Setup

```bash
npm install
cp .env.example .env
```

**1. Bot** — message `@BotFather`, `/newbot`, keep the token. Set
`TELEGRAM_WEBHOOK_SECRET` to any long random string.

**2. Database** — create a project at neon.tech, paste the connection string,
then `npm run db:push`.

**3. Google** — in Cloud Console: new project, enable the Gmail and Calendar
APIs, create an OAuth client (Web, redirect
`http://localhost:3000/api/oauth/callback`), add yourself as a test user. Then:

```bash
npm run google-auth
```

Open the printed URL, approve, paste the refresh token into `.env`.

**4. Seed yourself**

```bash
npm run seed you@example.com
```

**5. Deploy** — push to Vercel, paste the env vars, then:

```bash
npm run set-webhook https://your-app.vercel.app
```

**6. Link** — send `/link you@example.com` to your bot.

**7. Cron** — Vercel Hobby cron runs once a day, so Gmail polling lives in
GitHub Actions. Add repo secrets `APP_URL` and `CRON_SECRET`.

## Scripts

| | |
|---|---|
| `npm run dev` | local dev |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:push` | apply schema to Neon |
| `npm run seed <email>` | create your user and sample contacts |
| `npm run google-auth` | one-time OAuth, prints a refresh token |
| `npm run set-webhook <url>` | point Telegram at your deployment |

## Next

- Better Auth + dashboard: connect Google and link Telegram without the CLI
- `/brief` endpoint for an 8am summary on the same cron
- Gmail push notifications instead of polling
- WhatsApp, once the shape stops changing
