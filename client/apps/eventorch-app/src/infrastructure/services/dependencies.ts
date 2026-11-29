import { ApprovalService } from "@/features/approvals/services/approval.service";
import { AuthService } from "@/features/authentication/index";
import { BudgetEstimateService } from "@/features/budgeting/services/budget-estimate.service";
import { BudgetService } from "@/features/budgeting/services/budget.service";
import { BudgetingPlanningService } from "@/features/budgeting/services/planning-service";
import { CollaborationService } from "@/features/collaboration/services/collaboration.service";
import { ConceptReviewService } from "@/features/concept/services/concept-review.service";
import { ConceptPlanningService } from "@/features/concept/services/planning-service";
import { DeliveryPackagesPlanningService } from "@/features/delivery-packages/services/planning-service";
import { DocumentsService } from "@/features/documents/services/documents.service";
import { EventsService } from "@/features/event-workspace/services/events.service";
import { EventWorkspacePlanningService } from "@/features/event-workspace/services/planning-service";
import { FinancialControlService } from "@/features/financial-control/services/financial-control.service";
import { ProcurementPlanningService } from "@/features/procurement/services/planning-service";
import { RiskManagementPlanningService } from "@/features/risk-management/services/planning-service";
import { ServiceEngagementsPlanningService } from "@/features/service-engagements/services/planning-service";
import { ProvidersService } from "@/features/suppliers/services/providers.service";
import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import { type IDependencyContainer } from "@/infrastructure/services/types";

const dependencies = {
  PLANNING_RISK_MANAGEMENT: Symbol("RiskManagementPlanningService"),
  PLANNING_EVENT_WORKSPACE: Symbol("EventWorkspacePlanningService"),
  PLANNING_CONCEPT: Symbol("ConceptPlanningService"),
  PLANNING_BUDGETING: Symbol("BudgetingPlanningService"),
  PLANNING_SERVICE_ENGAGEMENTS: Symbol("ServiceEngagementsPlanningService"),
  PLANNING_PROCUREMENT: Symbol("ProcurementPlanningService"),
  PLANNING_DELIVERY_PACKAGES: Symbol("DeliveryPackagesPlanningService"),
  HTTP_ADAPTER: Symbol("httpAdapter"),
  AUTH_SERVICE: Symbol("AuthService"),
  EVENTS_SERVICE: Symbol("EventsService"),
  PROVIDERS_SERVICE: Symbol("ProvidersService"),
  BUDGET_SERVICE: Symbol("BudgetService"),
  BUDGET_ESTIMATE_SERVICE: Symbol("BudgetEstimateService"),
  APPROVAL_SERVICE: Symbol("ApprovalService"),
  CONCEPT_REVIEW_SERVICE: Symbol("ConceptReviewService"),
  COLLABORATION_SERVICE: Symbol("CollaborationService"),
  FINANCIAL_CONTROL_SERVICE: Symbol("FinancialControlService"),
  DOCUMENTS_SERVICE: Symbol("DocumentsService"),
};

const httpAdapter = new HttpAdapter();
const authService = new AuthService(httpAdapter);
const eventsService = new EventsService(httpAdapter);
const providersService = new ProvidersService(httpAdapter);
const budgetService = new BudgetService(httpAdapter);
const budgetEstimateService = new BudgetEstimateService(httpAdapter);
const approvalService = new ApprovalService(httpAdapter);
const conceptReviewService = new ConceptReviewService(httpAdapter);
const collaborationService = new CollaborationService(httpAdapter);
const financialControlService = new FinancialControlService(httpAdapter);
const documentsService = new DocumentsService(httpAdapter);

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
container.add(dependencies.BUDGET_SERVICE, budgetService);
container.add(dependencies.BUDGET_ESTIMATE_SERVICE, budgetEstimateService);
container.add(dependencies.APPROVAL_SERVICE, approvalService);
container.add(dependencies.CONCEPT_REVIEW_SERVICE, conceptReviewService);
container.add(dependencies.COLLABORATION_SERVICE, collaborationService);
container.add(dependencies.FINANCIAL_CONTROL_SERVICE, financialControlService);
container.add(dependencies.DOCUMENTS_SERVICE, documentsService);

export { container, dependencies };

container.add(
  dependencies.PLANNING_DELIVERY_PACKAGES,
  new DeliveryPackagesPlanningService(httpAdapter),
);

container.add(
  dependencies.PLANNING_PROCUREMENT,
  new ProcurementPlanningService(httpAdapter),
);

container.add(
  dependencies.PLANNING_SERVICE_ENGAGEMENTS,
  new ServiceEngagementsPlanningService(httpAdapter),
);

container.add(
  dependencies.PLANNING_BUDGETING,
  new BudgetingPlanningService(httpAdapter),
);

container.add(
  dependencies.PLANNING_CONCEPT,
  new ConceptPlanningService(httpAdapter),
);

container.add(
  dependencies.PLANNING_EVENT_WORKSPACE,
  new EventWorkspacePlanningService(httpAdapter),
);

container.add(
  dependencies.PLANNING_RISK_MANAGEMENT,
  new RiskManagementPlanningService(httpAdapter),
);
