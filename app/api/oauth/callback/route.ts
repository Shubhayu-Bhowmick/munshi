import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { google } from 'googleapis';
import { db, users } from '@/db';
import { createSession } from '@/lib/session';

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get('code');
  if (!code) redirect('/?error=no_code');

  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:3000/api/oauth/callback',
  );

  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  const { data: profile } = await google.oauth2({ version: 'v2', auth: client }).userinfo.get();
  const email = profile.email?.toLowerCase();
  if (!email) redirect('/?error=no_email');

  const [existing] = await db.select().from(users).where(eq(users.email, email));

  let userId: string;
  if (existing) {
    userId = existing.id;
    await db.update(users).set({
      name: profile.name ?? existing.name,
      // Google only returns a refresh token on first consent; keep the old one otherwise.
      googleRefreshToken: tokens.refresh_token ?? existing.googleRefreshToken,
    }).where(eq(users.id, userId));
  } else {
    userId = randomUUID();
    await db.insert(users).values({
      id: userId,
      email,
      name: profile.name ?? null,
      googleRefreshToken: tokens.refresh_token ?? null,
    });
  }

  await createSession(userId);
  redirect('/dashboard');
}
