import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/session';
import { Button } from '@/components/ui/button';

// Authenticated, per-user data read from cookies — blocking is correct here.
export const instant = false;

const NAV = [
  { href: '/dashboard', label: 'Activity' },
  { href: '/dashboard/connections', label: 'Connections' },
  { href: '/dashboard/contacts', label: 'Contacts' },
  { href: '/dashboard/instructions', label: 'Instructions' },
];

export default async function DashboardLayout({ children }: LayoutProps<'/dashboard'>) {
  const user = await currentUser();
  if (!user) redirect('/');

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="font-mono text-sm font-medium tracking-tight">
              munshi<span className="text-muted-foreground">.</span>
            </Link>
            <nav className="hidden gap-6 sm:flex">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
              {user.email}
            </span>
            <form action="/api/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
        <nav className="flex gap-6 overflow-x-auto border-t px-6 py-2 sm:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap text-sm text-muted-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">{children}</main>
    </div>
  );
}
