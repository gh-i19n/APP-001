import Link from "next/link";

export default function RootPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <span className="mb-6 inline-grid h-10 w-10 place-items-center rounded-xl bg-primary font-serif text-xl font-medium italic text-primary-foreground">
          e
        </span>
        <h1 className="font-serif text-2xl font-medium tracking-tight text-foreground m-0 mb-2">
          Eventorch Vendor Portal
        </h1>
        <p className="text-foreground-muted text-sm leading-relaxed m-0 mb-8">
          Manage your service assignments, confirm deliverables, and coordinate
          with event planners — all in one place.
        </p>
        <Link
          href="/login"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          Sign in to your vendor account
        </Link>
      </div>
    </main>
  );
}
