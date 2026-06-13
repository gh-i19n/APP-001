/* Catalog views */
export { EventListView } from "./_views/catalog/event-list";
export { HomePageView } from "./_views/catalog/home-page";
export { CreateEventFormView } from "./_views/catalog/create-event-form";

/* Planning views */
export { GraphView } from "./_views/planning/graph-view";

/* Lifecycle dashboards */
export {
  EventorchDependenciesDashboard,
  EventorchPlanDashboard,
  EventorchRisksDashboard,
  EventorchServicesDashboard,
} from "./_views/dashboards";

/* Team & clients view */
export { EventTeamAndClientsView } from "./_views/dashboards/team-clients-view";

/* Workspace tool grid + capability sub-pages */
export { WorkspaceView } from "./_views/workspace/workspace-view";
export { CapabilityView } from "./_views/workspace/capability-view";

/* Budget Builder tool */
export { BudgetBuilderView } from "./_views/workspace/budget-builder/budget-builder-view";

/* RFP Builder tool */
export { RfpBuilderView } from "./_views/workspace/rfp-builder/rfp-builder-view";

/* Client governance portal */
export { GovernancePortal } from "./_views/governance/governance-portal";

/* Vendor portal */
export { VendorPortal } from "./_views/vendor/vendor-portal";

/* Collaborators view */
export { CollaboratorsView } from "./_views/collaborators/collaborators-view";

/* Public brief intake */
export { ExternalBriefPage } from "./_views/brief/external-brief-page";

/* Services */
export { EventsService } from "./services/events.service";
export { ProvidersService } from "./services/providers.service";
export { CorporateEventPlanService } from "./services/corporate-event-plan.service";
