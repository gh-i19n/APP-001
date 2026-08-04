import Link from "next/link";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";

/** Frames authentication forms with a restrained Eventorch brand panel. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh overflow-hidden">
      <div className="flex min-h-dvh">
        {/* Brand/Story panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-inverse-surface p-10 text-inverse-foreground lg:flex lg:w-5/12 xl:w-2/5 xl:p-14">
          <div className="absolute -top-1/5 -right-1/5 w-3/5 aspect-square rounded-full bg-primary/6 blur-3xl" />
          <div className="absolute -bottom-1/10 -left-1/10 w-2/5 aspect-square rounded-full bg-primary-hover/4 blur-2xl" />

          <div className="relative z-1">
            <Link className="inline-flex items-center gap-2.5 mb-12" href="/">
              <span className="grid place-items-center w-8 h-8 rounded-lg bg-inverse-foreground text-inverse-surface font-serif text-lg italic font-medium">
                e
              </span>
              <span className="font-serif text-xl italic font-semibold tracking-tight text-inverse-foreground">
                Event
                <span className="not-italic font-normal opacity-60">orch</span>
              </span>
            </Link>

            <p className="text-primary-hover/80 text-xs font-semibold mb-4">
              Event orchestration platform
            </p>
            <h1 className="font-serif text-4xl lg:text-5xl 2xl:text-6xl font-normal tracking-tight leading-none text-inverse-foreground m-0 max-w-96">
              A calm workspace for{" "}
              <em className="text-primary-hover italic">brief-led</em> event
              operations.
            </h1>

            <div className="grid grid-cols-3 gap-6 py-5 mt-10 border-t border-b border-inverse-muted/25 max-w-96">
              {[
                { value: "01", label: "Capture" },
                { value: "02", label: "Plan" },
                { value: "03", label: "Operate" },
              ].map((item) => (
                <span key={item.label}>
                  <span className="block text-3xl leading-none text-inverse-foreground">
                    {item.value}
                  </span>
                  <span className="block text-xs text-inverse-muted mt-2">
                    {item.label}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="relative z-1">
            <p className="text-lg leading-relaxed text-inverse-muted max-w-md m-0">
              Coordinate services, dependencies, risks, and readiness from a
              workspace shaped for repeated planning work.
            </p>
          </div>
        </div>

        {/* Form panel */}
        <div className="flex-1 flex flex-col min-h-dvh">
          <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
            <Link
              className="inline-flex items-center gap-2.5 lg:hidden"
              href="/"
            >
              <span className="grid h-7 w-7 place-items-center rounded-md bg-primary font-serif text-base italic text-primary-foreground">
                e
              </span>
              <span className="font-serif text-lg italic font-medium tracking-tight text-foreground">
                Event
                <span className="text-primary not-italic font-normal">orch</span>
              </span>
            </Link>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-3">
              <ThemeSwitcher />
            </div>
          </header>

          <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-8 sm:p-6 lg:p-12">
            <div className="w-full max-w-md">{children}</div>
          </div>
        </div>
      </div>
    </main>
  );
}
