import Link from 'next/link';
import { ThemeSwitcher } from '@eventorch/ui/components/theme-switcher';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="h-screen bg-background text-foreground overflow-hidden">
      <div className="flex h-screen flex-col">
        <header className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
          <Link href="/login" className="text-sm font-semibold">
            Event Orchestrator
          </Link>
          <ThemeSwitcher />
        </header>

        <section className="grid flex-1 min-h-0 lg:grid-cols-2">
          <div className="hidden border-r border-border bg-muted lg:flex lg:flex-col lg:justify-between lg:p-10">
            <div className="space-y-3">
              <p className="text-sm font-medium text-primary">
                Event Planning Cockpit
              </p>
              <h1 className="max-w-xl text-4xl font-semibold leading-tight">
                Plan corporate events with clear tasks, owners, and execution
                flow.
              </h1>
            </div>
            <p className="max-w-md text-sm text-muted-foreground">
              Coordinate timelines, dependencies, and team activity from a
              focused workspace built for repeat event operations.
            </p>
          </div>

          <div className="flex items-center justify-center overflow-y-auto px-6 py-12">
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
