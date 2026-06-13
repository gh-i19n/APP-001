import { HttpAdapter } from "../http/http-adapter";
import { type IDependencyContainer } from "./types";
import { AuthService } from "@/modules/auth";
import { EventsService } from "@/modules/events/services/events.service";
import { CorporateEventPlanService } from "@/modules/events/services/corporate-event-plan.service";
import { ProvidersService } from "@/modules/events/services/providers.service";
import { ToolsService } from "@/modules/events/services/tools.service";
import { BudgetService } from "@/modules/events/services/budget.service";
import { ProposalService } from "@/modules/events/services/proposal.service";
import { ApprovalService } from "@/modules/events/services/approval.service";
import { VendorPortalService } from "@/modules/events/services/vendor-portal.service";

const dependencies = {
  HTTP_ADAPTER: Symbol("httpAdapter"),
  AUTH_SERVICE: Symbol("AuthService"),
  EVENTS_SERVICE: Symbol("EventsService"),
  PROVIDERS_SERVICE: Symbol("ProvidersService"),
  CORPORATE_EVENT_PLAN_SERVICE: Symbol("CorporateEventPlanService"),
  TOOLS_SERVICE: Symbol("ToolsService"),
  BUDGET_SERVICE: Symbol("BudgetService"),
  PROPOSAL_SERVICE: Symbol("ProposalService"),
  APPROVAL_SERVICE: Symbol("ApprovalService"),
  VENDOR_PORTAL_SERVICE: Symbol("VendorPortalService"),
};

const httpAdapter = new HttpAdapter();
const authService = new AuthService(httpAdapter);
const eventsService = new EventsService(httpAdapter);
const providersService = new ProvidersService(httpAdapter);
const corporateEventPlanService = new CorporateEventPlanService(httpAdapter);
const toolsService = new ToolsService(httpAdapter);
const budgetService = new BudgetService(httpAdapter);
const proposalService = new ProposalService(httpAdapter);
const approvalService = new ApprovalService(httpAdapter);
const vendorPortalService = new VendorPortalService(httpAdapter);

class DependencyContainer implements IDependencyContainer {
  private readonly dependencies = new Map<symbol, unknown>();

  add<T>(key: symbol, dependency: T) {
    this.dependencies.set(key, dependency);
  }

  get<T>(key: symbol): T {
    return this.dependencies.get(key) as T;
  }
}

const container = new DependencyContainer();

container.add(dependencies.HTTP_ADAPTER, httpAdapter);
container.add(dependencies.AUTH_SERVICE, authService);
container.add(dependencies.EVENTS_SERVICE, eventsService);
container.add(dependencies.PROVIDERS_SERVICE, providersService);
container.add(
  dependencies.CORPORATE_EVENT_PLAN_SERVICE,
  corporateEventPlanService,
);
container.add(dependencies.TOOLS_SERVICE, toolsService);
container.add(dependencies.BUDGET_SERVICE, budgetService);
container.add(dependencies.PROPOSAL_SERVICE, proposalService);
container.add(dependencies.APPROVAL_SERVICE, approvalService);
container.add(dependencies.VENDOR_PORTAL_SERVICE, vendorPortalService);

export { container, dependencies };
