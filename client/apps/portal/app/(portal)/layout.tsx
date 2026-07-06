import type { ReactNode } from "react";

export default function PortalLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="h-14 border-b border-rule bg-paper flex items-center px-6 gap-3">
        <span className="inline-grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-base italic">
          e
        </span>
        <span className="font-serif text-base italic font-medium tracking-tight text-ink">
          Event<span className="text-accent not-italic font-normal">orch</span>
        </span>
        <span className="text-ink-5 text-xs font-medium tracking-widest uppercase ml-1">
          Portal
        </span>
      </header>
      <main>{children}</main>
    </div>
  );
}
