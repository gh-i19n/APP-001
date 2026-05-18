import { HttpAdapter } from '../http/http-adapter';
import { type IDependencyContainer } from './types';
import { AuthService } from '@/modules/auth/services/auth.service';
import { EventsService } from '@/modules/events/services/events.service';
import { MockBlueprintService } from '@/modules/events/services/mock-blueprint.service';
import { ProvidersService } from '@/modules/events/services/providers.service';
import { ServicesService } from '@/modules/events/services/services.service';
import { DependenciesService } from '@/modules/events/services/dependencies.service';
import { PlanEngineService } from '@/modules/events/services/plan-engine.service';
import { PlanningBudgetService } from '@/modules/events/services/planning-budget.service';
import { PlanningSnapshotService } from '@/modules/events/services/planning-snapshot.service';
import { RisksService } from '@/modules/events/services/risks.service';
import { ReviewService } from '@/modules/events/services/review.service';

const dependencies = {
  HTTP_ADAPTER: Symbol('httpAdapter'),
  AUTH_SERVICE: Symbol('AuthService'),
  EVENTS_SERVICE: Symbol('EventsService'),
  MOCK_BLUEPRINT_SERVICE: Symbol('MockBlueprintService'),
  PROVIDERS_SERVICE: Symbol('ProvidersService'),
  SERVICES_SERVICE: Symbol('ServicesService'),
  DEPENDENCIES_SERVICE: Symbol('DependenciesService'),
  PLAN_ENGINE_SERVICE: Symbol('PlanEngineService'),
  PLANNING_BUDGET_SERVICE: Symbol('PlanningBudgetService'),
  PLANNING_SNAPSHOT_SERVICE: Symbol('PlanningSnapshotService'),
  RISKS_SERVICE: Symbol('RisksService'),
  REVIEW_SERVICE: Symbol('ReviewService'),
};

const httpAdapter = new HttpAdapter();
const authService = new AuthService(httpAdapter);
const eventsService = new EventsService(httpAdapter);
const mockBlueprintService = new MockBlueprintService();
const providersService = new ProvidersService(httpAdapter);
const servicesService = new ServicesService(httpAdapter);
const dependenciesService = new DependenciesService(httpAdapter);
const planEngineService = new PlanEngineService(httpAdapter);
const planningBudgetService = new PlanningBudgetService(httpAdapter);
const planningSnapshotService = new PlanningSnapshotService(httpAdapter);
const risksService = new RisksService(httpAdapter);
const reviewService = new ReviewService(httpAdapter);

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
container.add(dependencies.MOCK_BLUEPRINT_SERVICE, mockBlueprintService);
container.add(dependencies.PROVIDERS_SERVICE, providersService);
container.add(dependencies.SERVICES_SERVICE, servicesService);
container.add(dependencies.DEPENDENCIES_SERVICE, dependenciesService);
container.add(dependencies.PLAN_ENGINE_SERVICE, planEngineService);
container.add(dependencies.PLANNING_BUDGET_SERVICE, planningBudgetService);
container.add(dependencies.PLANNING_SNAPSHOT_SERVICE, planningSnapshotService);
container.add(dependencies.RISKS_SERVICE, risksService);
container.add(dependencies.REVIEW_SERVICE, reviewService);

export { container, dependencies };
