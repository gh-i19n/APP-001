import { PackagePlanningWorkspace } from "@/modules/events";

/** Opens the Coordination planning canvas without the application shell. */
export default function MasterPlanFullscreenPage() {
  return <PackagePlanningWorkspace fullscreen />;
}
