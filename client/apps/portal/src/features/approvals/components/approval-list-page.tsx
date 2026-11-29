import { ClientPortal } from "@eventorch/public-portals";

export default async function ClientApprovalsPage({
  params,
}: {
  readonly params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ClientPortal token={token} view="approvals" />;
}
