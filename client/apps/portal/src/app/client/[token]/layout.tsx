import { ClientWorkspaceShell } from "@eventorch/public-portals";
import type { ReactNode } from "react";

export default async function ClientLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ClientWorkspaceShell token={token}>{children}</ClientWorkspaceShell>;
}
