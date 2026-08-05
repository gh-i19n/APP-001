import type { ReactNode } from "react";

export default function VendorLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="h-14 border-b border-border bg-surface flex items-center px-6 gap-3">
        <span className="inline-grid h-7 w-7 place-items-center rounded-md bg-primary font-serif text-base italic text-primary-foreground">
          e
        </span>
        <span className="font-serif text-base italic font-medium tracking-tight text-foreground">
          Event<span className="text-primary not-italic font-normal">orch</span>
        </span>
        <span className="text-foreground-muted text-xs font-medium ml-1">
          Vendor
        </span>
      </header>
      <main>{children}</main>
    </div>
  );
}
