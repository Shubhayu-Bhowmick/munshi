# Munshi

An AI operations layer for Indian SMEs. The user talks to it in Hinglish by
voice; it does the work and asks before acting.

A *munshi* was a secretary and record-keeper — handled your correspondence,
kept your accounts. That's the product.

## Who it's for

Indian small-business owners and freelancers. They live in messaging apps, send
voice notes in mixed Hindi/English, and do not open dashboards. The conversation
is the interface; the web app is for setup and oversight only.

## v1 scope

In: Telegram (text + voice), Hinglish speech-to-text, calendar availability and
booking, Gmail polling with drafted replies, an approval gate on every outbound
action, contacts for name-to-email resolution.

Out, deliberately: WhatsApp (Meta verification eats a week — port once the shape
is stable), a visual workflow builder (users won't author workflows; preferences
are stated in conversation and stored in `preferences`), invoices and GST, and
any long-running worker process.

## Architecture

Everything is request-triggered. There is no worker.

```
Telegram webhook ──┐
                   ├─→ dedupe → normalize → agent loop → approval gate → tools
GitHub Actions ────┘                                           │
  → /api/poll-gmail                                            └→ Telegram card
                                                                   │
                                            user taps yes → /api/telegram → execute
```

The agent runs read-only tools inline and feeds results back. The moment it
reaches for a tool in `NEEDS_APPROVAL`, it stops, writes a `pending_actions`
row, and returns. That row is the checkpoint — the function can die, the user
can reply an hour later, and `approve()` resumes from there.

## Rules that must not be broken

1. **The approval gate is the product.** Nothing touching the outside world
   executes without an explicit yes. Never add a bypass or auto-approve.
2. **Dedupe on Telegram `update_id` before any work.** Telegram retries when
   you're slow; without this you book meetings twice.
3. **Multi-tenant everywhere.** Every table carries `userId`, including the
   Gmail poll cursor. No global state.
4. **All LLM calls go through `lib/llm.ts`.** Model pricing moves fast — Sarvam's
   own LLM went up 7x overnight in August 2026.
5. **Reason in English, draft in the original language.** Sarvam returns both a
   transcript and a translation; Indic script costs noticeably more tokens, so
   classification runs on the English and replies go out in the user's register.
6. **Cache the system prompt.** It carries contacts and preferences, and cached
   input is ~90% cheaper. That's where the token bill comes from.
7. **No Redis, no queue service, no worker, no vector DB.** If something exceeds
   the function budget, say so rather than adding infrastructure.
8. **Auth and Google connection are one flow.** Sign in with Google requests
   calendar and gmail scopes at consent. Don't build them separately.

## Constraints

- Vercel Hobby functions cap at 300s. Any route calling the agent sets
  `export const maxDuration = 300`.
- Vercel Hobby cron fires once a day — anything more frequent is GitHub Actions.
- Vercel Hobby is non-commercial. Pro before launch.
- Target ₹200–300 per user per month. Route cheap work to a small model, don't
  wake the agent for mail that obviously needs no reply, and summarise old state
  rather than carrying raw transcripts forward.

## Layout

```
app/api/telegram/     webhook: dedupe, transcribe, run, reply, /link
app/api/poll-gmail/   hit by GitHub Actions every 5 min
agent/run.ts          the loop and the approval checkpoint
agent/tools.ts        tool defs; NEEDS_APPROVAL is the gate
lib/llm.ts            swappable model client
lib/sarvam.ts         speech to text, both languages
lib/telegram.ts       send, approve, download voice
lib/google.ts         calendar + gmail, per-user token
db/schema.ts          users, telegram_links, contacts, preferences,
                      messages, pending_actions, updates, poll_state
scripts/              one-time setup: google-auth, seed, set-webhook
```

## Conventions

- Anything touching tokens or the database is server-side only.
- Validate the webhook secret on every inbound route.
- Errors go to the user's Telegram, not just the console.
- Adding a tool means deciding which side of the approval gate it sits on.
