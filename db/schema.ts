import {
  pgTable, text, timestamp, jsonb, bigint, index, uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * Multi-tenant from day one. Every row carries userId — adding it later, once
 * there is real data, is a migration nobody enjoys.
 *
 * For v1 there is exactly one user (you), seeded by hand. Better Auth takes
 * over this table when the dashboard lands.
 */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  googleRefreshToken: text('google_refresh_token'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/** Maps a Telegram chat to an account. Created by the /link CODE flow. */
export const telegramLinks = pgTable('telegram_links', {
  chatId: text('chat_id').primaryKey(),
  userId: text('user_id').notNull(),
  linkedAt: timestamp('linked_at').defaultNow().notNull(),
});

/** Telegram update ids already handled. Dedupe lives here — see rule 2. */
export const updates = pgTable('updates', {
  updateId: bigint('update_id', { mode: 'number' }).primaryKey(),
  seenAt: timestamp('seen_at').defaultNow().notNull(),
});

/**
 * Identity resolution. "Sharma ji" in a voice note and sharma@acme.com in
 * Gmail are the same person; without this the agent cannot connect a spoken
 * instruction to an email thread, and the product is a voice-controlled
 * calendar.
 */
export const contacts = pgTable(
  'contacts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    displayName: text('display_name').notNull(),
    aliases: jsonb('aliases').$type<string[]>().default([]).notNull(),
    email: text('email'),
    phone: text('phone'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('contacts_user_idx').on(t.userId)],
);

/** Preferences the user states in conversation, read back into the prompt. */
export const preferences = pgTable(
  'preferences',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    text: text('text').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('preferences_user_idx').on(t.userId)],
);

/** Every inbound message, normalised to one shape whatever channel it came from. */
export const messages = pgTable(
  'messages',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    source: text('source', { enum: ['telegram', 'gmail'] }).notNull(),
    externalId: text('external_id').notNull(),
    contactId: text('contact_id'),
    threadKey: text('thread_key'),
    bodyText: text('body_text').notNull(),
    bodyOriginal: text('body_original'),
    lang: text('lang'),
    raw: jsonb('raw').notNull(),
    receivedAt: timestamp('received_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('messages_source_external_idx').on(t.source, t.externalId),
    index('messages_user_received_idx').on(t.userId, t.receivedAt),
  ],
);

/**
 * An action the agent wants to take but has not taken. This row IS the
 * checkpoint: the function can die, the user can reply an hour later, and
 * execution resumes from exactly here.
 */
export const pendingActions = pgTable(
  'pending_actions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    messageId: text('message_id').notNull(),
    tool: text('tool').notNull(),
    args: jsonb('args').$type<Record<string, unknown>>().notNull(),
    summary: text('summary').notNull(),
    status: text('status', {
      enum: ['pending', 'approved', 'rejected', 'executed', 'failed'],
    }).default('pending').notNull(),
    result: jsonb('result'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at'),
  },
  (t) => [index('pending_user_status_idx').on(t.userId, t.status, t.createdAt)],
);

/** Gmail cursor, per user — never global. */
export const pollState = pgTable('poll_state', {
  userId: text('user_id').primaryKey(),
  lastRunAt: timestamp('last_run_at').defaultNow().notNull(),
});

/** One-time codes for binding a Telegram chat to an account from the dashboard. */
export const linkCodes = pgTable('link_codes', {
  code: text('code').primaryKey(),
  userId: text('user_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
