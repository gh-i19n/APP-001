"use client";

import { VendorWorkspaceShell } from "@eventorch/public-portals";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { supplierApi, SupplierApiError, type SupplierProfile } from "../lib/supplier-client";

const navigation = [
  { label: "Quote requests", href: "/workspace", icon: "ClipboardList" as const },
  { label: "Business profile", href: "/workspace/profile", icon: "Briefcase" as const },
];

export function useSupplierProfile() {
  return useQuery({ queryKey: ["supplier-profile"],
    queryFn: () => supplierApi<SupplierProfile>("session"), retry: false });
}

export function SupplierAccountShell({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const profile = useSupplierProfile();

  async function signOut() {
    await fetch("/api/supplier/session", { method: "DELETE" });
    router.replace("/login");
    router.refresh();
  }

  if (profile.isLoading) return <main className="mx-auto max-w-5xl p-8" role="status">
    <Icon name="Briefcase" size={22} />
    <p className="mt-3 text-sm text-foreground-muted">Loading supplier workspace…</p>
  </main>;
  if (profile.isError && !(profile.error instanceof SupplierApiError && profile.error.status === 401)) {
    return <main className="mx-auto max-w-xl p-8" role="alert">
      <Icon name="Warning2" size={24} />
      <h1 className="mt-4 text-2xl font-semibold">Workspace unavailable</h1>
      <p className="text-sm text-foreground-muted">We could not load your supplier account. Try again.</p>
      <Button className="mt-4" variant="outline" onClick={() => profile.refetch()}>Try again</Button>
    </main>;
  }
  if (profile.isError || !profile.data) return <main className="mx-auto max-w-xl p-8">
    <Icon name="Briefcase" size={24} />
    <h1 className="mt-4 text-2xl font-semibold">Sign in to your supplier workspace</h1>
    <p className="text-sm text-foreground-muted">Your account session has ended. Sign in to see your business requests.</p>
    <Button asChild className="mt-4"><Link href="/login">Sign in</Link></Button>
  </main>;

  return <VendorWorkspaceShell accountWorkspace title={title} supplierName={profile.data.businessName}
    navigation={navigation}>
    <div className="mx-auto max-w-5xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-end">
        <Button size="sm" type="button" variant="ghost" onClick={signOut}>
          <Icon name="LogoutCurve" size={15} />Sign out
        </Button>
      </div>
      {children}
    </div>
  </VendorWorkspaceShell>;
}
