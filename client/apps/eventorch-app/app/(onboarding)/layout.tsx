"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useSession } from "@/lib/session";
import { Icon } from "@eventorch/ui/lib/icons/icon";

export default function OnboardingLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useSession();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?returnTo=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  if (status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-3" role="status">
        <Icon name="Loader2" size={20} className="animate-spin" />
        Loading your workspace…
      </div>
    );
  }

  if (status === "unauthenticated") return null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-4 py-8 sm:p-6">
      <div className="w-full max-w-4xl">{children}</div>
    </main>
  );
}
