import { VendorPortal } from "@eventorch/public-portals";

export default async function VendorPortalPage({
  params,
}: {
  readonly params: Promise<{ readonly token: string }>;
}) {
  const { token } = await params;
  return <VendorPortal token={token} />;
}
