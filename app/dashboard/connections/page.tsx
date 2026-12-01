import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { db, linkCodes, telegramLinks } from '@/db';
import { currentUser } from '@/lib/session';
import { Button } from '@/components/ui/button';
import { generateLinkCode } from '../actions';

// Authenticated, per-user data read from cookies — blocking is correct here.
export const instant = false;

function Status({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        className={`inline-flex size-5 items-center justify-center rounded-full border ${
          ok ? 'bg-foreground text-background' : 'text-muted-foreground'
        }`}
      >
        {ok ? <Check className="size-3" /> : <X className="size-3" />}
      </span>
      {children}
    </span>
  );
}

export default async function ConnectionsPage() {
  const user = await currentUser();
  if (!user) redirect('/');

  const [[link], [code]] = await Promise.all([
    db.select().from(telegramLinks).where(eq(telegramLinks.userId, user.id)),
    db.select().from(linkCodes).where(eq(linkCodes.userId, user.id)),
  ]);

  const googleConnected = Boolean(user.googleRefreshToken);

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Connections</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Munshi needs both to be useful.
        </p>
      </div>

      <section className="rounded-lg border">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-medium tracking-tight">Google</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Calendar and Gmail. Granted when you signed in.
            </p>
          </div>
          <Status ok={googleConnected}>
            {googleConnected ? user.email : 'Not connected'}
          </Status>
        </div>
        {!googleConnected && (
          <div className="border-t p-5">
            <Button asChild size="sm">
              <a href="/api/auth/google">Grant access</a>
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">
              Google only returns a refresh token on first consent. If this says not
              connected, sign in again to re-grant.
            </p>
          </div>
        )}
      </section>

      <section className="rounded-lg border">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-medium tracking-tight">Telegram</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Where you talk to it and approve things.
            </p>
          </div>
          <Status ok={Boolean(link)}>
            {link ? `Chat ${link.chatId}` : 'Not linked'}
          </Status>
        </div>

        <div className="border-t p-5">
          {code ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Send this to your bot on Telegram:
              </p>
              <div className="rounded-md border bg-secondary px-4 py-3 font-mono text-lg tracking-widest">
                /link {code.code}
              </div>
              <form action={generateLinkCode}>
                <Button type="submit" variant="ghost" size="sm">
                  Generate a new code
                </Button>
              </form>
            </div>
          ) : (
            <form action={generateLinkCode} className="space-y-3">
              <Button type="submit" size="sm">
                Generate link code
              </Button>
              <p className="text-xs text-muted-foreground">
                You&apos;ll send the code to your bot as a message.
              </p>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
