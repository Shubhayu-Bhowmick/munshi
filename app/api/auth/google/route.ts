import { redirect } from 'next/navigation';
import { google } from 'googleapis';

/**
 * Rule 8: auth and the Google connection are one flow. Signing in *is*
 * connecting Gmail and Calendar — one consent screen, not two.
 */
const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/gmail.modify',
];

export async function GET() {
  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:3000/api/oauth/callback',
  );

  redirect(
    client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent', // forces a refresh token on repeat sign-ins
      scope: SCOPES,
    }),
  );
}
