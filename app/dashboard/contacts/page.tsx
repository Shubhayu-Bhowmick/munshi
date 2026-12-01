import { asc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { db, contacts } from '@/db';
import { currentUser } from '@/lib/session';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addContact, deleteContact } from '../actions';

// Authenticated, per-user data read from cookies — blocking is correct here.
export const instant = false;

export default async function ContactsPage() {
  const user = await currentUser();
  if (!user) redirect('/');
  const rows = await db
    .select()
    .from(contacts)
    .where(eq(contacts.userId, user.id))
    .orderBy(asc(contacts.displayName));

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Contacts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          How Munshi knows that &ldquo;Sharma ji&rdquo; means an email address. Without
          these it can&apos;t act on a name.
        </p>
      </div>

      <form action={addContact} className="rounded-lg border p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="displayName">Name</Label>
            <Input id="displayName" name="displayName" placeholder="Rakesh Sharma" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="aliases">What you call them</Label>
            <Input id="aliases" name="aliases" placeholder="Sharma ji, Sharma" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" placeholder="sharma@acme.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" name="phone" placeholder="+91…" />
          </div>
        </div>
        <Button type="submit" size="sm" className="mt-5">
          Add contact
        </Button>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="text-sm text-muted-foreground">No contacts yet.</p>
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {rows.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-medium">{c.displayName}</p>
                {c.aliases.length > 0 && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    also: {c.aliases.join(', ')}
                  </p>
                )}
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {[c.email, c.phone].filter(Boolean).join(' · ') || 'no contact details'}
                </p>
              </div>
              <form action={deleteContact}>
                <input type="hidden" name="id" value={c.id} />
                <Button type="submit" variant="ghost" size="icon" aria-label="Delete contact">
                  <Trash2 className="size-4" />
                </Button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
