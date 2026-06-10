"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useSession } from "@/lib/session";

export default function OnboardingLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-4 border-ink/20 border-t-ink" />
      </div>
    );
  }

  if (status === "unauthenticated") return null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-4 py-8 sm:p-6">
      <div className="w-full max-w-[480px]">{children}</div>
    </main>
  );
}
