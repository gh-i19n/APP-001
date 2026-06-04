import type { ReactNode } from 'react';

export default function PortalLayout({ children }: { readonly children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="h-14 border-b border-rule bg-paper flex items-center px-6 gap-3">
        <span className="inline-grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
          e
        </span>
        <span className="font-serif text-[17px] italic font-medium tracking-[-0.015em] text-ink">
          Event<span className="text-accent not-italic font-normal">orch</span>
        </span>
        <span className="text-ink-5 text-[11px] font-medium tracking-[0.1em] uppercase ml-1">
          Portal
        </span>
      </header>
      <main>{children}</main>
    </div>
  );
}
