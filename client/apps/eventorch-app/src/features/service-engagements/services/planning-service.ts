import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import { loadEventSnapshot } from "@/shared/event-context/load-event-snapshot";
import type {
  PackageScheduleWindow,
  ServiceDeliverableInput,
  ServiceEngagementStatus,
  ServiceSourcingRoute,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  CapabilityCatalogListResult,
  CapabilityCatalogResult,
  DependencyEdgeItem,
  EventCapability,
  ServiceRequirementItem,
  ServiceTiming,
} from "@eventorch/api/contracts/corporate-planning";
import type {
  ApiResponse,
  DependencyType,
} from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export class ServiceEngagementsPlanningService {
  constructor(private readonly http: HttpAdapter) {}

  /** Opens an external provider relationship beneath the package. */
  async createPackageEngagement(
    eventId: string,
    packageId: string,
    input: {
      readonly name: string;
      readonly brief: string;
      readonly sourcingRoute: ServiceSourcingRoute;
      readonly completionCheck?: string;
      readonly estimatedAmount: number;
      readonly coordinatorPackageMemberId: string;
      readonly targetDeliveryDate?: string;
      readonly scheduleWindow?: PackageScheduleWindow;
      readonly deliverables?: readonly ServiceDeliverableInput[];
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements`,
      input,
    );
    return unwrap(response?.data, "Unable to create the provider engagement.");
  }

  /**
   * Corrects a provider service's descriptive detail in place.
   *
   * Distinct from `transitionPackageEngagement`, which moves the service along
   * its procurement lifecycle. This one only fixes what the record says, so a
   * planner can repair a typo or revise an estimate without cancelling and
   * recreating the service and losing its trail.
   */
  async updatePackageEngagement(
    eventId: string,
    packageId: string,
    engagementId: string,
    input: {
      readonly name: string;
      readonly brief: string;
      readonly sourcingRoute?: ServiceSourcingRoute;
      readonly completionCheck?: string;
      readonly estimatedAmount: number;
      readonly coordinatorPackageMemberId: string;
      readonly targetDeliveryDate?: string;
      readonly scheduleWindow?: PackageScheduleWindow;
      readonly deliverables?: readonly ServiceDeliverableInput[];
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}`,
      input,
    );
    return unwrap(response?.data, "Unable to update the provider service.");
  }

  /** Assigns the package member coordinating a provider service. */
  async assignPackageEngagementCoordinator(
    eventId: string,
    packageId: string,
    engagementId: string,
    coordinatorPackageMemberId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/coordinator`,
      { coordinatorPackageMemberId },
    );
    return unwrap(response?.data, "Unable to assign the service coordinator.");
  }

  /** Advances the provider relationship independently of package status. */
  async transitionPackageEngagement(
    eventId: string,
    packageId: string,
    engagementId: string,
    status: ServiceEngagementStatus,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/status`,
      { status },
    );
    return unwrap(response?.data, "Unable to change the provider engagement.");
  }

  async choosePackageEngagementRoute(
    eventId: string,
    packageId: string,
    engagementId: string,
    route: ServiceSourcingRoute,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/sourcing-route`,
      { route },
    );
    return unwrap(
      response?.data,
      "Unable to choose the service sourcing route.",
    );
  }

  async confirmPackageEngagementArrangement(
    eventId: string,
    packageId: string,
    engagementId: string,
    reference: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/confirm-arrangement`,
      { reference },
    );
    return unwrap(response?.data, "Unable to confirm the service arrangement.");
  }

  /** Accepts a delivered provider service against its completion check. */
  async acceptPackageServiceCompletion(
    eventId: string,
    packageId: string,
    engagementId: string,
    completionNote: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/accept-completion`,
      { completionNote },
    );
    return unwrap(response?.data, "Unable to accept service completion.");
  }

  /** Cancels an active provider need while preserving the planner's reason. */
  async cancelPackageEngagement(
    eventId: string,
    packageId: string,
    engagementId: string,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/cancel`,
      { reason },
    );
    return unwrap(response?.data, "Unable to cancel the provider service.");
  }

  async getServiceRequirements(
    planId: string,
  ): Promise<ServiceRequirementItem[]> {
    const response = await this.http.get<ApiResponse<ServiceRequirementItem[]>>(
      `/api/v1/planning/plans/${planId}/services`,
    );
    return unwrap(response?.data, "Unable to get service requirements.");
  }

  async createServiceRequirement(
    planId: string,
    input: {
      readonly serviceName: string;
      readonly capabilityType: EventCapability | null;
      readonly priority: string;
      readonly category?: string | null;
      readonly timing?: string | null;
      readonly description?: string | null;
      readonly ownerRole?: string | null;
    },
  ): Promise<ServiceRequirementItem> {
    const response = await this.http.post<ApiResponse<ServiceRequirementItem>>(
      `/api/v1/planning/plans/${planId}/services`,
      input,
    );
    return unwrap(response?.data, "Unable to add service.");
  }

  async deleteService(planId: string, serviceId: string): Promise<void> {
    await this.http.delete(
      `/api/v1/planning/plans/${planId}/services/${serviceId}`,
    );
  }

  async duplicateService(
    planId: string,
    serviceId: string,
  ): Promise<{ id: string }> {
    const response = await this.http.post<ApiResponse<{ id: string }>>(
      `/api/v1/planning/plans/${planId}/services/${serviceId}/duplicate`,
      {},
    );
    return unwrap(response?.data, "Unable to duplicate service.");
  }

  async updateServiceRequirement(
    serviceRequirementId: string,
    fields: Record<string, unknown>,
  ): Promise<ServiceRequirementItem> {
    const response = await this.http.patch<ApiResponse<ServiceRequirementItem>>(
      `/api/v1/planning/plans/services/${serviceRequirementId}`,
      fields,
    );
    return unwrap(response?.data, "Unable to update service requirement.");
  }

  async updateServiceRequirementTiming(
    serviceRequirementId: string,
    timing: ServiceTiming,
  ): Promise<ServiceRequirementItem> {
    const response = await this.http.patch<ApiResponse<ServiceRequirementItem>>(
      `/api/v1/planning/plans/services/${serviceRequirementId}/timing`,
      { timing },
    );
    return unwrap(response?.data, "Unable to update service timing.");
  }

  async getDependencyEdges(planId: string): Promise<DependencyEdgeItem[]> {
    const response = await this.http.get<ApiResponse<DependencyEdgeItem[]>>(
      `/api/v1/planning/plans/${planId}/dependencies`,
    );
    return unwrap(response?.data, "Unable to get dependency edges.");
  }

  async addPlanningDependency(input: {
    readonly eventId: string;
    readonly data: {
      readonly upstreamServiceId: string;
      readonly downstreamServiceId: string;
      readonly dependencyType: DependencyType;
      readonly isBlocking: boolean;
      readonly lagDays: number;
      readonly critical: boolean;
      readonly reason: string;
    };
  }): Promise<DependencyEdgeItem> {
    const snapshot = await loadEventSnapshot(this.http, input.eventId);
    const response = await this.http.post<ApiResponse<DependencyEdgeItem>>(
      `/api/v1/planning/plans/${snapshot.overview.planId}/dependencies`,
      input.data,
    );
    return unwrap(response?.data, "Unable to create planning dependency.");
  }

  async removePlanningDependency(input: {
    readonly eventId: string;
    readonly dependencyId: string;
  }): Promise<void> {
    const snapshot = await loadEventSnapshot(this.http, input.eventId);
    await this.http.delete<void>(
      `/api/v1/planning/plans/${snapshot.overview.planId}/dependencies/${input.dependencyId}`,
    );
  }

  /** The catalog services one capability offers, with their current plan state. */
  async getCapabilityCatalog(
    planId: string,
    capability: EventCapability,
  ): Promise<CapabilityCatalogResult> {
    const response = await this.http.get<ApiResponse<CapabilityCatalogResult>>(
      `/api/v1/planning/plans/${planId}/catalog/capability/${capability}`,
    );
    return unwrap(response?.data, "Unable to load the capability catalog.");
  }

  /**
   * Every capability with its catalog services.
   *
   * There is no add-a-capability counterpart: the seven headings are fixed and
   * always exist, so this only answers "what can I buy under each?".
   */
  async getCapabilityCatalogList(
    planId: string,
  ): Promise<CapabilityCatalogListResult> {
    const response = await this.http.get<
      ApiResponse<CapabilityCatalogListResult>
    >(`/api/v1/planning/plans/${planId}/catalog/capabilities`);
    return unwrap(response?.data, "Unable to load the capability catalog.");
  }

  async addCatalogService(
    planId: string,
    capability: EventCapability,
    serviceSlug: string,
  ): Promise<void> {
    await this.http.post(
      `/api/v1/planning/plans/${planId}/catalog/capability/${capability}/add/${serviceSlug}`,
      {},
    );
  }

  async removeCatalogService(
    planId: string,
    capability: EventCapability,
    serviceSlug: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/planning/plans/${planId}/catalog/capability/${capability}/remove/${serviceSlug}`,
    );
  }
}
