import Link from 'next/link';
import { ArrowRight, Calendar, Check, Mic, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { currentUser } from '@/lib/session';

// Authenticated, per-user data read from cookies — blocking is correct here.
export const instant = false;

const STEPS = [
  {
    n: '01',
    hi: 'बोलिए',
    t: 'Say it',
    d: 'A voice note on Telegram. Hindi, English, or the mix you actually speak.',
  },
  {
    n: '02',
    hi: 'समझा',
    t: 'It works it out',
    d: 'Reads your calendar, resolves who you meant, drafts the reply.',
  },
  {
    n: '03',
    hi: 'पूछेगा',
    t: 'It asks first',
    d: 'Nothing is sent or booked until you tap yes. Every time.',
  },
];

export default async function Home() {
  const user = await currentUser();

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="font-mono text-sm font-medium tracking-tight">
            munshi<span className="text-muted-foreground">.</span>
          </Link>
          <Button asChild size="sm" variant={user ? 'outline' : 'default'}>
            <Link href={user ? '/dashboard' : '/api/auth/google'}>
              {user ? 'Dashboard' : 'Sign in'}
            </Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div className="grid-bg pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-5xl px-6 pb-24 pt-24 sm:pt-32">
            <p className="mb-8 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-foreground" />
              An operations layer for Indian SMEs
            </p>

            <h1 className="max-w-3xl text-5xl font-medium leading-[1.05] tracking-tighter sm:text-7xl">
              Voice notes in.
              <br />
              <span className="text-muted-foreground">Work done.</span>
            </h1>

            <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Tell it what you need the way you&apos;d tell a person —{' '}
              <span className="text-foreground">
                &ldquo;Sharma ji ko kal 4 baje ka time de do&rdquo;
              </span>{' '}
              — and it books the meeting, drafts the mail, and waits for your yes.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/api/auth/google">
                  Connect Google <ArrowRight className="size-4" />
                </Link>
              </Button>
              <span className="font-mono text-xs text-muted-foreground">
                Free while it&apos;s in your hands only
              </span>
            </div>
          </div>
        </section>

        {/* Steps */}
        <section className="border-b">
          <div className="mx-auto max-w-5xl px-6">
            <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {STEPS.map((s) => (
                <div key={s.n} className="py-12 sm:px-8 sm:first:pl-0 sm:last:pr-0">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
                    <span className="text-xl tracking-tight">{s.hi}</span>
                  </div>
                  <h3 className="mt-4 font-medium tracking-tight">{s.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The approval gate — the actual differentiator */}
        <section className="border-b">
          <div className="mx-auto grid max-w-5xl gap-12 px-6 py-24 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-3xl font-medium tracking-tighter sm:text-4xl">
                It never acts
                <br />
                behind your back.
              </h2>
              <p className="mt-6 text-muted-foreground">
                Most assistants either do nothing useful or do something alarming. Munshi
                stops at the edge: anything that leaves your account — an email, an
                invite, a payment reminder — waits for one tap.
              </p>
              <ul className="mt-8 space-y-3 text-sm">
                {[
                  'Reads your calendar before proposing a time',
                  'Knows Sharma ji is sharma@acme.com',
                  'Drafts in the language you spoke',
                  'Waits. Always.',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4 shrink-0" />
                    <span className="text-muted-foreground">{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* A mock approval card */}
            <div className="rounded-xl border p-2">
              <div className="rounded-lg border bg-secondary/40 p-5">
                <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Telegram
                </p>
                <div className="mt-4 space-y-3">
                  <div className="flex gap-2.5 rounded-lg rounded-tr-sm border bg-background px-4 py-3 text-sm">
                    <Mic className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <span className="italic">
                      Sharma ji ko kal 4 baje ka time de do aur invoice bhej dena
                    </span>
                  </div>
                  <div className="rounded-lg rounded-tl-sm border bg-background px-4 py-3">
                    <p className="flex items-center gap-2.5 text-sm font-medium">
                      <Calendar className="size-3.5 shrink-0 text-muted-foreground" />
                      Meeting — Rakesh Sharma
                    </p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      Tomorrow, 16:00 IST · sharma@acme.com
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="flex items-center justify-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs font-medium text-background">
                        <Check className="size-3.5" /> Yes
                      </div>
                      <div className="flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium">
                        <X className="size-3.5" /> No
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Close */}
        <section>
          <div className="mx-auto max-w-5xl px-6 py-24 text-center">
            <p className="font-mono text-sm text-muted-foreground">मुंशी</p>
            <h2 className="mx-auto mt-6 max-w-xl text-balance text-3xl font-medium tracking-tighter sm:text-4xl">
              A munshi kept your books and wrote your letters.
              <br />
              <span className="text-muted-foreground">This one does it in your pocket.</span>
            </h2>
            <Button asChild size="lg" className="mt-10">
              <Link href="/api/auth/google">
                Get started <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6 font-mono text-xs text-muted-foreground">
          <span>munshi</span>
          <span>Built in India</span>
        </div>
      </footer>
    </div>
  );
}
