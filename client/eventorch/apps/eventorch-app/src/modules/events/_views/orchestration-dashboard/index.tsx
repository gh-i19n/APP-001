'use client';

import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { PlannerBoard } from '../../components/planner-board';

export function OrchestrationDashboardView() {
  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => <PlannerBoard blueprint={blueprint} />}
    </EventWorkspaceShell>
  );
}
