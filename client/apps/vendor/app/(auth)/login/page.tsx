export default function LoginPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
            Vendor portal
          </div>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-ink m-0">
            Sign in to your vendor account
          </h1>
          <p className="text-ink-4 text-sm mt-1.5 m-0">
            Access your service assignments and event coordination workspace.
          </p>
        </div>

        <div className="bg-eo-card border border-rule rounded-lg p-6 space-y-4">
          <p className="text-sm text-ink-3 leading-relaxed m-0">
            Vendor accounts are created when an event planner sends you an
            invitation. Accept the invitation link in your email to get started.
          </p>
          <div className="h-px bg-rule" />
          <p className="text-xs text-ink-5 m-0">
            Already have an account? Sign-in form coming soon.
          </p>
        </div>
      </div>
    </main>
  );
}
