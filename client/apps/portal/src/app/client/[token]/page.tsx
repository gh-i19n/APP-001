import { ClientPortal } from "@eventorch/public-portals";

export default async function ClientPortalPage({
  params,
}: {
  readonly params: Promise<{ readonly token: string }>;
}) {
  const { token } = await params;
  return <ClientPortal token={token} />;
}
