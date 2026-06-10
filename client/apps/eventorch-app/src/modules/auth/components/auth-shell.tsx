import Link from "next/link";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh overflow-hidden">
      <div className="flex min-h-dvh">
        {/* Brand/Story panel */}
        <div className="hidden lg:flex lg:w-[45%] xl:w-[42%] relative flex-col justify-between p-10 xl:p-14 bg-auth-panel text-auth-panel-ink overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.04] pointer-events-none"
            style={{
              backgroundImage: `
                radial-gradient(circle at 25% 25%, var(--accent-2) 1px, transparent 1px),
                radial-gradient(circle at 75% 75%, var(--accent-2) 1px, transparent 1px)
              `,
              backgroundSize: "48px 48px",
            }}
          />
          <div className="absolute top-[-20%] right-[-20%] w-[60%] aspect-square rounded-full bg-accent/6 blur-[100px]" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[40%] aspect-square rounded-full bg-accent-2/4 blur-[80px]" />

          <div className="relative z-[1]">
            <Link className="inline-flex items-center gap-2.5 mb-12" href="/">
              <span className="grid place-items-center w-8 h-8 rounded-lg bg-auth-panel-ink text-auth-panel font-serif text-[19px] italic font-medium">
                e
              </span>
              <span className="font-serif text-[21px] italic font-semibold tracking-[-0.015em] text-auth-panel-ink">
                Event
                <span className="not-italic font-normal opacity-60">orch</span>
              </span>
            </Link>

            <p className="text-accent-2/80 text-[11px] font-semibold uppercase tracking-[0.16em] mb-4">
              Event orchestration platform
            </p>
            <h1 className="font-serif text-[clamp(36px,5vw,64px)] font-normal tracking-[-0.025em] leading-[0.98] text-auth-panel-ink m-0 max-w-[540px]">
              A calm workspace for{" "}
              <em className="text-accent-2 italic">brief-led</em> event
              operations.
            </h1>

            <div className="grid grid-cols-3 gap-6 py-5 mt-10 border-t border-b border-auth-panel-muted/25 max-w-[420px]">
              {[
                { value: "01", label: "Capture" },
                { value: "02", label: "Plan" },
                { value: "03", label: "Operate" },
              ].map((item) => (
                <span key={item.label}>
                  <span className="block font-serif text-[30px] leading-none text-auth-panel-ink">
                    {item.value}
                  </span>
                  <span className="block text-[10.5px] uppercase tracking-[0.14em] text-auth-panel-muted mt-2">
                    {item.label}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="relative z-[1]">
            <p className="font-serif text-[18px] leading-[1.6] text-auth-panel-muted max-w-[460px] m-0">
              Coordinate services, dependencies, risks, and readiness from a
              workspace shaped for repeated planning work.
            </p>
          </div>
        </div>

        {/* Form panel */}
        <div className="flex-1 flex flex-col min-h-dvh">
          <header className="flex h-16 items-center justify-between border-b border-rule bg-paper px-4 sm:px-6">
            <Link
              className="inline-flex items-center gap-2.5 lg:hidden"
              href="/"
            >
              <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
                e
              </span>
              <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
                Event
                <span className="text-accent not-italic font-normal">orch</span>
              </span>
            </Link>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-3">
              <ThemeSwitcher />
            </div>
          </header>

          <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-8 sm:p-6 lg:p-12">
            <div className="w-full max-w-[440px]">{children}</div>
          </div>
        </div>
      </div>
    </main>
  );
}
