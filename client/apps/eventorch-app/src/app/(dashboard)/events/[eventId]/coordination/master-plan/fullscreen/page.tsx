import { PackagePlanningWorkspace } from "@/features/delivery-packages/components/package-planning-workspace";

/** Opens the Coordination planning canvas without the application shell. */
export default function MasterPlanFullscreenPage() {
  return <PackagePlanningWorkspace fullscreen />;
}
