import { ConceptWorkflowView } from "@/modules/events";

export default async function ConceptStagePage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  await params;
  return <ConceptWorkflowView />;
}
