"use client";

import {
  supplierApi,
  SupplierApiError,
} from "@/infrastructure/http/supplier-client";
import { type SupplierProfile } from "@/shared/supplier/types";
import { Icon } from "@eventorch/icons";
import { VendorWorkspaceShell } from "@eventorch/public-portals";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

const navigation = [
  {
    label: "Quote requests",
    href: "/workspace",
    icon: "ClipboardList" as const,
  },
  {
    label: "Business profile",
    href: "/workspace/profile",
    icon: "Briefcase" as const,
  },
];

export function useSupplierProfile() {
  return useQuery({
    queryKey: ["supplier-profile"],
    queryFn: () => supplierApi<SupplierProfile>("session"),
    retry: false,
  });
}

export function SupplierAccountShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const profile = useSupplierProfile();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      const response = await fetch("/api/supplier/session", {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Sign out failed");
      router.replace("/login");
      router.refresh();
    } catch {
      setSignOutError(
        "Could not sign out. Check your connection and try again.",
      );
      setSigningOut(false);
    }
  }

  if (profile.isLoading)
    return (
      <main className="mx-auto max-w-5xl p-8" role="status">
        <Icon name="Briefcase" size={22} />
        <p className="mt-3 text-sm text-foreground-muted">
          Loading supplier workspace…
        </p>
      </main>
    );
  if (
    profile.isError &&
    !(profile.error instanceof SupplierApiError && profile.error.status === 401)
  ) {
    return (
      <main className="mx-auto max-w-xl p-8" role="alert">
        <Icon name="Warning2" size={24} />
        <h1 className="mt-4 text-2xl font-semibold">Workspace unavailable</h1>
        <p className="text-sm text-foreground-muted">
          We could not load your supplier account. Try again.
        </p>
        <Button
          className="mt-4"
          variant="outline"
          onClick={() => profile.refetch()}
        >
          Try again
        </Button>
      </main>
    );
  }
  if (profile.isError || !profile.data)
    return (
      <main className="mx-auto max-w-xl p-8">
        <Icon name="Briefcase" size={24} />
        <h1 className="mt-4 text-2xl font-semibold">
          Sign in to your supplier workspace
        </h1>
        <p className="text-sm text-foreground-muted">
          Your account session has ended. Sign in to see your business requests.
        </p>
        <Button asChild className="mt-4">
          <Link href="/login">Sign in</Link>
        </Button>
      </main>
    );

  return (
    <VendorWorkspaceShell
      accountWorkspace
      title={title}
      supplierName={profile.data.businessName}
      navigation={navigation}
    >
      <div className="mx-auto max-w-5xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-end">
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={signOut}
            disabled={signingOut}
          >
            <Icon
              name={signingOut ? "Loader2" : "LogoutCurve"}
              size={15}
              className={signingOut ? "animate-spin" : undefined}
            />
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
        {signOutError ? (
          <p className="mb-5 text-sm text-destructive" role="alert">
            {signOutError}
          </p>
        ) : null}
        {children}
      </div>
    </VendorWorkspaceShell>
  );
}
