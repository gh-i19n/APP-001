import Link from "next/link";

export default function RootPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <div className="text-center max-w-sm">
        <span className="inline-grid place-items-center w-10 h-10 rounded-xl bg-ink text-paper font-serif text-xl italic font-medium mb-6">
          e
        </span>
        <h1 className="font-serif text-2xl font-medium tracking-tight text-ink m-0 mb-2">
          Eventorch Vendor Portal
        </h1>
        <p className="text-ink-4 text-sm leading-relaxed m-0 mb-8">
          Manage your service assignments, confirm deliverables, and coordinate
          with event planners — all in one place.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center h-10 px-5 rounded-lg bg-ink text-paper text-sm font-medium hover:bg-ink/90 transition-colors"
        >
          Sign in to your vendor account
        </Link>
      </div>
    </main>
  );
}
