import { HttpAdapter } from '../http/http-adapter';
import { type IDependencyContainer } from './types';
import { AuthService } from '@/modules/auth/services/auth.service';
import { EventsService } from '@/modules/events/services/events.service';
import { MockBlueprintService } from '@/modules/events/services/mock-blueprint.service';

const dependencies = {
  HTTP_ADAPTER: Symbol('httpAdapter'),
  AUTH_SERVICE: Symbol('AuthService'),
  EVENTS_SERVICE: Symbol('EventsService'),
  MOCK_BLUEPRINT_SERVICE: Symbol('MockBlueprintService'),
};

const httpAdapter = new HttpAdapter();
const authService = new AuthService(httpAdapter);
const eventsService = new EventsService(httpAdapter);
const mockBlueprintService = new MockBlueprintService();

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

export { container, dependencies };
