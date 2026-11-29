import { BriefBuilder } from "@/features/brief-builder/components/brief-builder";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Draft event brief · Eventorch",
  robots: { index: false, follow: false },
};
export default async function BriefDraftPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ draftId: string }>;
  readonly searchParams: Promise<{ continue?: string; revision?: string }>;
}) {
  const { draftId } = await params;
  if (
    !/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
      draftId,
    )
  )
    notFound();
  const query = await searchParams;
  return (
    <BriefBuilder
      key={draftId}
      draftId={draftId}
      continueToPlanning={query.continue === "1"}
      acceptedRevision={query.revision ? Number(query.revision) : undefined}
    />
  );
}
