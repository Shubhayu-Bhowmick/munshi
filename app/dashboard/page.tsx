import { desc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { Clock, Mic, Mail } from 'lucide-react';
import { db, messages, pendingActions } from '@/db';
import { currentUser } from '@/lib/session';
import { Badge } from '@/components/ui/badge';

// Authenticated, per-user data read from cookies — blocking is correct here.
export const instant = false;

const STATUS_LABEL: Record<string, string> = {
  pending: 'Waiting on you',
  executed: 'Done',
  rejected: 'Dropped',
  failed: 'Failed',
  approved: 'Approved',
};

function when(d: Date) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

export default async function ActivityPage() {
  const user = await currentUser();
  if (!user) redirect('/');

  const [actions, recent] = await Promise.all([
    db.select().from(pendingActions)
      .where(eq(pendingActions.userId, user.id))
      .orderBy(desc(pendingActions.createdAt))
      .limit(40),
    db.select().from(messages)
      .where(eq(messages.userId, user.id))
      .orderBy(desc(messages.receivedAt))
      .limit(20),
  ]);

  const waiting = actions.filter((a) => a.status === 'pending');

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Activity</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          What Munshi did, and what it&apos;s holding.
        </p>
      </div>

      <div className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
        {[
          { label: 'Waiting on you', value: waiting.length },
          { label: 'Actions taken', value: actions.filter((a) => a.status === 'executed').length },
          { label: 'Messages seen', value: recent.length },
        ].map((s) => (
          <div key={s.label} className="bg-background p-5">
            <p className="font-mono text-3xl tracking-tight tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-4 font-medium tracking-tight">Actions</h2>
        {actions.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <p className="text-sm text-muted-foreground">
              Nothing yet. Send your bot a voice note.
            </p>
          </div>
        ) : (
          <div className="divide-y rounded-lg border">
            {actions.map((a) => (
              <div key={a.id} className="flex items-start gap-4 p-4">
                <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{a.tool}</span>
                    <Badge variant={a.status === 'pending' ? 'default' : 'secondary'}>
                      {STATUS_LABEL[a.status] ?? a.status}
                    </Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                    {a.summary.replace(/<[^>]+>/g, '')}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                    {when(a.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-medium tracking-tight">Incoming</h2>
        {recent.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          </div>
        ) : (
          <div className="divide-y rounded-lg border">
            {recent.map((m) => (
              <div key={m.id} className="flex items-start gap-4 p-4">
                {m.source === 'telegram' ? (
                  <Mic className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0 flex-1">
                  {m.bodyOriginal && (
                    <p className="text-sm italic text-muted-foreground">{m.bodyOriginal}</p>
                  )}
                  <p className="mt-0.5 break-words text-sm">{m.bodyText}</p>
                  <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                    {m.source}
                    {m.lang && m.lang !== 'unknown' ? ` · ${m.lang}` : ''} · {when(m.receivedAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
