import { ClientPortal } from "@eventorch/public-portals";

export default async function ClientApprovalPage({
  params,
}: {
  readonly params: Promise<{ token: string; approvalId: string }>;
}) {
  const { token, approvalId } = await params;
  return <ClientPortal approvalId={approvalId} token={token} view="approval" />;
}
