import Link from 'next/link';
import { ThemeSwitcher } from '@eventorch/ui/components/theme-switcher';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh overflow-hidden">
      <div className="flex flex-col min-h-dvh">
        <header className="flex items-center justify-between h-16 px-6 border-b border-rule">
          <Link className="inline-flex items-center gap-2.5" href="/">
            <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
              e
            </span>
            <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
              Event<span className="text-accent not-italic font-normal">orch</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeSwitcher />
          </div>
        </header>

        <section className="grid flex-1 min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(440px,0.86fr)]">
          <div className="hidden lg:flex flex-col justify-between p-11 bg-auth-panel text-auth-panel-ink">
            <div>
              <p className="text-accent-2 text-[11px] font-semibold uppercase tracking-[0.16em] mb-3.5">Planning cockpit</p>
              <h1 className="font-serif text-[clamp(40px,4.8vw,72px)] font-normal tracking-[-0.025em] leading-[1] text-auth-panel-ink max-w-[620px] m-0">
                A calm workspace for <em className="text-accent-2 italic">brief-led</em> event operations.
              </h1>
              <div className="grid grid-cols-3 gap-[18px] py-[18px] mt-[38px] border-t border-b border-auth-panel-muted/44">
                <span>
                  <span className="block font-serif text-[28px] text-auth-panel-ink">01</span>
                  <span className="block text-[10.5px] uppercase tracking-[0.14em] text-auth-panel-muted">Brief</span>
                </span>
                <span>
                  <span className="block font-serif text-[28px] text-auth-panel-ink">02</span>
                  <span className="block text-[10.5px] uppercase tracking-[0.14em] text-auth-panel-muted">Plan</span>
                </span>
                <span>
                  <span className="block font-serif text-[28px] text-auth-panel-ink">03</span>
                  <span className="block text-[10.5px] uppercase tracking-[0.14em] text-auth-panel-muted">Operate</span>
                </span>
              </div>
            </div>
            <p className="font-serif text-[20px] leading-[1.55] text-auth-panel-muted max-w-[520px]">
              Coordinate services, dependencies, risks, and readiness from a
              workspace shaped for repeated planning work.
            </p>
          </div>

          <div className="flex items-center justify-center overflow-y-auto p-8 px-[18px] lg:p-12">
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
