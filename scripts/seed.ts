/**
 * Create your user row and a couple of contacts.
 *   npx tsx --env-file=.env scripts/seed.ts you@example.com
 *
 * Identity resolution is what makes "reply to Sharma" work — without contacts
 * this is just a voice-controlled calendar.
 */
import { randomUUID } from 'node:crypto';
import { db, contacts, users } from '../db';

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error('usage: tsx scripts/seed.ts <your email>');

const userId = randomUUID();

await db.insert(users).values({
  id: userId,
  email,
  googleRefreshToken: process.env.GOOGLE_REFRESH_TOKEN ?? null,
}).onConflictDoNothing();

await db.insert(contacts).values({
  id: randomUUID(),
  userId,
  displayName: 'Rakesh Sharma',
  aliases: ['Sharma ji', 'Sharma'],
  email: 'sharma@example.com',
}).onConflictDoNothing();

console.log(`seeded user ${email} (${userId})`);
console.log('now send /link ' + email + ' to your bot on Telegram');
process.exit(0);
