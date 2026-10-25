"use client";

import { useSession } from "@/infrastructure/session/index";
import { Icon } from "@eventorch/icons";
import { Card, CardContent } from "@eventorch/ui/primitives/card";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect } from "react";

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
      <main className="flex min-h-dvh items-center justify-center bg-surface px-4 py-8 sm:p-6">
        <Card className="w-full max-w-4xl gap-0 p-0">
          <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <p
              className="m-0 flex items-center gap-2 text-sm text-foreground-muted"
              role="status"
            >
              <Icon name="Loader2" size={20} className="animate-spin" />
              Loading your workspace…
            </p>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (status === "unauthenticated") return null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-4 py-8 sm:p-6">
      <div className="w-full max-w-4xl">{children}</div>
    </main>
  );
}
