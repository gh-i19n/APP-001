import { ConceptWorkflowView } from "@/features/concept/components/concept-workflow-view";

export default async function ConceptStagePage({
  params,
}: {
  readonly params: Promise<{ readonly eventId: string }>;
}) {
  await params;
  return <ConceptWorkflowView />;
}
