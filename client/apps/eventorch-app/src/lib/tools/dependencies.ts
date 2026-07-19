import { HttpAdapter } from "../http/http-adapter";
import { type IDependencyContainer } from "./types";
import { AuthService } from "@/modules/auth";
import { EventsService } from "@/modules/events/services/events.service";
import { CorporateEventPlanService } from "@/modules/events/services/corporate-event-plan.service";
import { ProvidersService } from "@/modules/events/services/providers.service";
import { BudgetService } from "@/modules/events/services/budget.service";
import { BudgetEstimateService } from "@/modules/events/services/budget-estimate.service";
import { ProposalService } from "@/modules/events/services/proposal.service";
import { ApprovalService } from "@/modules/events/services/approval.service";
import { ConceptReviewService } from "@/modules/events/services/concept-review.service";
import { CollaborationService } from "@/modules/events/services/collaboration.service";
import { FinancialControlService } from "@/modules/events/services/financial-control.service";
import { DocumentsService } from "@/modules/events/services/documents.service";

const dependencies = {
  HTTP_ADAPTER: Symbol("httpAdapter"),
  AUTH_SERVICE: Symbol("AuthService"),
  EVENTS_SERVICE: Symbol("EventsService"),
  PROVIDERS_SERVICE: Symbol("ProvidersService"),
  CORPORATE_EVENT_PLAN_SERVICE: Symbol("CorporateEventPlanService"),
  BUDGET_SERVICE: Symbol("BudgetService"),
  BUDGET_ESTIMATE_SERVICE: Symbol("BudgetEstimateService"),
  PROPOSAL_SERVICE: Symbol("ProposalService"),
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
const corporateEventPlanService = new CorporateEventPlanService(httpAdapter);
const budgetService = new BudgetService(httpAdapter);
const budgetEstimateService = new BudgetEstimateService(httpAdapter);
const proposalService = new ProposalService(httpAdapter);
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
container.add(
  dependencies.CORPORATE_EVENT_PLAN_SERVICE,
  corporateEventPlanService,
);
container.add(dependencies.BUDGET_SERVICE, budgetService);
container.add(dependencies.BUDGET_ESTIMATE_SERVICE, budgetEstimateService);
container.add(dependencies.PROPOSAL_SERVICE, proposalService);
container.add(dependencies.APPROVAL_SERVICE, approvalService);
container.add(dependencies.CONCEPT_REVIEW_SERVICE, conceptReviewService);
container.add(dependencies.COLLABORATION_SERVICE, collaborationService);
container.add(dependencies.FINANCIAL_CONTROL_SERVICE, financialControlService);
container.add(dependencies.DOCUMENTS_SERVICE, documentsService);

export { container, dependencies };
