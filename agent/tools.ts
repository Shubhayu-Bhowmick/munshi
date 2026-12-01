import type { Tool } from '@/lib/llm';
import { createEvent, freeBusy, sendEmail } from '@/lib/google';

/**
 * Tools split in two. Read-only ones run inline; anything that touches the
 * outside world pauses for approval first.
 *
 * That split is the product. Never add a bypass.
 */
export const NEEDS_APPROVAL = new Set(['create_event', 'send_email']);

export const tools: Tool[] = [
  {
    name: 'check_availability',
    description:
      'Look up busy blocks on a given day. Always call this before proposing a time or calling create_event.',
    input_schema: {
      type: 'object',
      properties: {
        day: { type: 'string', description: 'Date as YYYY-MM-DD, IST' },
      },
      required: ['day'],
    },
  },
  {
    name: 'create_event',
    description: 'Create a calendar event. The user approves before this runs.',
    input_schema: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        startISO: { type: 'string', description: 'e.g. 2026-12-02T16:00:00+05:30' },
        endISO: { type: 'string' },
        attendee: { type: 'string', description: 'Email address, if known' },
      },
      required: ['summary', 'startISO', 'endISO'],
    },
  },
  {
    name: 'send_email',
    description:
      'Send an email. The user approves before this runs. Draft in the language the user wrote in.',
    input_schema: {
      type: 'object',
      properties: {
        to: { type: 'string' },
        subject: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
];

export async function execute(
  token: string,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case 'check_availability':
      return { busy: await freeBusy(token, String(args.day)) };
    case 'create_event':
      return createEvent(token, args as Parameters<typeof createEvent>[1]);
    case 'send_email':
      return sendEmail(token, args as Parameters<typeof sendEmail>[1]);
    default:
      throw new Error(`unknown tool: ${name}`);
  }
}

const esc = (s: unknown) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** What the approval card says. Short — it is read on a phone. */
export function describe(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case 'create_event':
      return [
        `📅 <b>${esc(args.summary)}</b>`,
        esc(args.startISO),
        args.attendee ? `With: ${esc(args.attendee)}` : '',
      ].filter(Boolean).join('\n');
    case 'send_email':
      return [
        `✉️ <b>To ${esc(args.to)}</b>`,
        `<b>${esc(args.subject)}</b>`,
        '',
        esc(String(args.body).slice(0, 600)),
      ].join('\n');
    default:
      return `${name}: ${esc(JSON.stringify(args).slice(0, 300))}`;
  }
}
