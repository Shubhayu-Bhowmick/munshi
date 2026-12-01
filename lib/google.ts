import { google } from 'googleapis';

export const IST = 'Asia/Kolkata';

/**
 * Per-user OAuth. The refresh token comes from the one-time localhost consent
 * (scripts/google-auth.ts) in v1, and from Better Auth once the dashboard
 * lands — the same sign-in grants both auth and API scopes.
 */
function auth(refreshToken: string) {
  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:3000/api/oauth/callback',
  );
  client.setCredentials({ refresh_token: refreshToken });
  return client;
}

export const calendar = (token: string) =>
  google.calendar({ version: 'v3', auth: auth(token) });
export const gmail = (token: string) =>
  google.gmail({ version: 'v1', auth: auth(token) });

/** Busy blocks for a day, so the agent proposes a slot that is actually free. */
export async function freeBusy(token: string, dayISO: string) {
  const res = await calendar(token).freebusy.query({
    requestBody: {
      timeMin: `${dayISO}T00:00:00+05:30`,
      timeMax: `${dayISO}T23:59:59+05:30`,
      timeZone: IST,
      items: [{ id: 'primary' }],
    },
  });
  return res.data.calendars?.primary?.busy ?? [];
}

export async function createEvent(
  token: string,
  a: { summary: string; startISO: string; endISO: string; attendee?: string },
) {
  const res = await calendar(token).events.insert({
    calendarId: 'primary',
    requestBody: {
      summary: a.summary,
      start: { dateTime: a.startISO, timeZone: IST },
      end: { dateTime: a.endISO, timeZone: IST },
      ...(a.attendee ? { attendees: [{ email: a.attendee }] } : {}),
    },
  });
  return { id: res.data.id, link: res.data.htmlLink };
}

export async function sendEmail(
  token: string,
  a: { to: string; subject: string; body: string },
) {
  const raw = Buffer.from(
    [
      `To: ${a.to}`,
      `Subject: ${a.subject}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      a.body,
    ].join('\r\n'),
  ).toString('base64url');

  const res = await gmail(token).users.messages.send({
    userId: 'me',
    requestBody: { raw },
  });
  return { id: res.data.id };
}
