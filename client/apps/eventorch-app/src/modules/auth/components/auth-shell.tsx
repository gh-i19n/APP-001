import Link from "next/link";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { Icon } from "@eventorch/ui/lib/icons/icon";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Shared frame for account entry and recovery. The task owns the main heading. */
export function AuthShell({ eyebrow, title, description, children, footer }: AuthShellProps) {
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5 sm:px-8 lg:px-12">
          <Link className="inline-flex items-center gap-2.5 rounded-md font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href="/">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Icon name="Calendar" size={18} aria-hidden="true" />
            </span>
            <span>Eventorch</span>
          </Link>
          <ThemeSwitcher />
        </header>

        <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <aside className="hidden border-r border-border bg-surface-subtle px-12 py-14 lg:flex lg:flex-col lg:justify-between xl:px-16" aria-label="About the planner workspace">
            <div className="max-w-md">
              <p className="m-0 text-xs font-semibold uppercase tracking-widest text-foreground-muted">Planner workspace</p>
              <h2 className="mt-8 text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
                Keep the whole event in view.
              </h2>
              <p className="mt-5 text-base leading-7 text-foreground-muted">
                Turn a brief into a plan, coordinate delivery, and keep decisions and evidence together.
              </p>
            </div>
            <div className="flex max-w-md flex-col gap-5 border-t border-border pt-7 text-sm">
              <div className="flex items-start gap-3"><Icon name="FileText" size={19} className="mt-0.5 text-foreground-muted" aria-hidden="true" /><span>Capture the brief and the plan it shapes.</span></div>
              <div className="flex items-start gap-3"><Icon name="Users" size={19} className="mt-0.5 text-foreground-muted" aria-hidden="true" /><span>Coordinate teams, clients, and providers.</span></div>
              <div className="flex items-start gap-3"><Icon name="FileCheck" size={19} className="mt-0.5 text-foreground-muted" aria-hidden="true" /><span>Track readiness and delivery evidence.</span></div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-col justify-center px-5 py-10 sm:px-8 lg:px-12 lg:py-14 xl:px-20">
            <div className="mx-auto w-full max-w-md">
              <p className="m-0 text-xs font-semibold uppercase tracking-widest text-foreground-muted">{eyebrow}</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
              <p className="mt-3 text-sm leading-6 text-foreground-muted">{description}</p>
              <div className="mt-8">{children}</div>
              {footer ? <div className="mt-7 text-sm text-foreground-muted">{footer}</div> : null}
            </div>
          </div>
        </div>
        <footer className="border-t border-border px-5 py-4 text-xs text-foreground-muted sm:px-8 lg:px-12">
          Planner access · <Link href="/" className="underline underline-offset-4 hover:text-foreground">Eventorch home</Link>
        </footer>
      </div>
    </main>
  );
}
