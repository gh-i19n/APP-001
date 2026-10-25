import { Icon } from "@eventorch/icons";
import Link from "next/link";

export default function RootPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <span className="mb-6 inline-grid h-10 w-10 place-items-center rounded-lg bg-primary text-xl font-semibold text-primary-foreground">
          e
        </span>
        <h1 className="font-sans text-2xl font-medium tracking-tight text-foreground m-0 mb-2">
          One workspace for your supplier work
        </h1>
        <p className="text-foreground-muted text-sm leading-relaxed m-0 mb-8">
          Register your business so planners can find and contact you. See every
          quote request across events in one place.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/register"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            <Icon name="Briefcase" size={16} />
            Register as a supplier
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-surface px-5 text-sm font-medium text-foreground hover:bg-surface-hover"
          >
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
