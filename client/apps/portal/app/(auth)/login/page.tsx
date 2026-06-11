export default function LoginPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
            Client portal
          </div>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-ink m-0">
            Sign in to your portal
          </h1>
          <p className="text-ink-4 text-sm mt-1.5 m-0">
            Access is granted via invitation from your event planner.
          </p>
        </div>

        <div className="bg-eo-card border border-rule rounded-lg p-6 space-y-4">
          <p className="text-sm text-ink-3 leading-relaxed m-0">
            Your planner will send you a secure access link by email. Use that
            link to enter your portal — no password needed.
          </p>
          <div className="h-px bg-rule" />
          <p className="text-xs text-ink-5 m-0">
            Expecting an invitation? Check your inbox and spam folder for a
            message from Eventorch.
          </p>
        </div>
      </div>
    </main>
  );
}
