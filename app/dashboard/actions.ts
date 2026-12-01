'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { db, contacts, linkCodes, preferences } from '@/db';
import { currentUser } from '@/lib/session';

async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Error('Not signed in');
  return user;
}

export async function addContact(formData: FormData) {
  const user = await requireUser();
  const displayName = String(formData.get('displayName') ?? '').trim();
  if (!displayName) return;

  await db.insert(contacts).values({
    id: randomUUID(),
    userId: user.id,
    displayName,
    aliases: String(formData.get('aliases') ?? '')
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
    email: String(formData.get('email') ?? '').trim() || null,
    phone: String(formData.get('phone') ?? '').trim() || null,
  });

  revalidatePath('/dashboard/contacts');
}

export async function deleteContact(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get('id'));
  await db.delete(contacts).where(and(eq(contacts.id, id), eq(contacts.userId, user.id)));
  revalidatePath('/dashboard/contacts');
}

export async function addInstruction(formData: FormData) {
  const user = await requireUser();
  const text = String(formData.get('text') ?? '').trim();
  if (!text) return;

  await db.insert(preferences).values({ id: randomUUID(), userId: user.id, text });
  revalidatePath('/dashboard/instructions');
}

export async function deleteInstruction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get('id'));
  await db.delete(preferences).where(and(eq(preferences.id, id), eq(preferences.userId, user.id)));
  revalidatePath('/dashboard/instructions');
}

/** A short code the user sends to the bot as `/link ABC123`. */
export async function generateLinkCode() {
  const user = await requireUser();
  const code = randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();

  await db.delete(linkCodes).where(eq(linkCodes.userId, user.id));
  await db.insert(linkCodes).values({ code, userId: user.id });

  revalidatePath('/dashboard/connections');
}
