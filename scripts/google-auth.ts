/**
 * Run once on your laptop to get a Google refresh token.
 *   npx tsx --env-file=.env scripts/google-auth.ts
 *
 * The deployed app never needs an inbound request for this, which is why v1
 * needs no domain. Better Auth replaces this when the dashboard lands.
 */
import { createServer } from 'node:http';
import { google } from 'googleapis';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/gmail.modify',
];

const client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  'http://localhost:3000/api/oauth/callback',
);

console.log('\nOpen this URL in your browser:\n');
console.log(client.generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: SCOPES }));

createServer(async (req, res) => {
  const code = new URL(req.url ?? '/', 'http://localhost:3000').searchParams.get('code');
  if (!code) {
    res.end('waiting for the redirect...');
    return;
  }
  const { tokens } = await client.getToken(code);
  console.log('\n--- paste this into .env ---\n');
  console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
  res.end('Done. Copy the refresh token from your terminal.');
  setTimeout(() => process.exit(0), 100);
}).listen(3000, () => console.log('\nListening on http://localhost:3000\n'));
