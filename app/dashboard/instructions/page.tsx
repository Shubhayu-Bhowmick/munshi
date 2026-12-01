import { desc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { db, preferences } from '@/db';
import { currentUser } from '@/lib/session';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { addInstruction, deleteInstruction } from '../actions';

// Authenticated, per-user data read from cookies — blocking is correct here.
export const instant = false;

const EXAMPLES = [
  'Always CC my accountant on anything with an invoice.',
  'Never book meetings before 11am.',
  'If a client asks about pricing, draft a reply but flag it as sensitive.',
  'Reply to vendors in Hindi, clients in English.',
];

export default async function InstructionsPage() {
  const user = await currentUser();
  if (!user) redirect('/');
  const rows = await db
    .select()
    .from(preferences)
    .where(eq(preferences.userId, user.id))
    .orderBy(desc(preferences.createdAt));

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Instructions</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Standing rules Munshi reads before every decision. Write them the way
          you&apos;d tell a new assistant — plain sentences, no syntax.
        </p>
      </div>

      <form action={addInstruction} className="space-y-3 rounded-lg border p-5">
        <Textarea
          name="text"
          required
          placeholder="Always CC my accountant on anything with an invoice."
        />
        <Button type="submit" size="sm">
          Add instruction
        </Button>
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8">
          <p className="text-sm text-muted-foreground">
            Nothing yet. Things people usually add:
          </p>
          <ul className="mt-4 space-y-2">
            {EXAMPLES.map((e) => (
              <li key={e} className="text-sm text-muted-foreground">
                <span className="mr-2 font-mono text-xs">—</span>
                {e}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {rows.map((p) => (
            <div key={p.id} className="flex items-start justify-between gap-4 p-4">
              <p className="text-sm">{p.text}</p>
              <form action={deleteInstruction}>
                <input type="hidden" name="id" value={p.id} />
                <Button type="submit" variant="ghost" size="icon" aria-label="Delete instruction">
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
