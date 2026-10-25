import { QuoteRequestPortal } from "@eventorch/public-portals";

export default async function QuoteRequestPage({
  params,
}: {
  readonly params: Promise<{ readonly token: string }>;
}) {
  const { token } = await params;
  return <QuoteRequestPortal token={token} />;
}
