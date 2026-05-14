import type {
  BlueprintReviewItem,
  BudgetLine,
  PlanningDeliverable,
  PlanningDependency,
  PlanningRisk,
  PlanningService,
} from '../types/orchestration';

/* ------------------------------------------------------------------ */
/*  Mock Blueprint Service — placeholder until backend service APIs   */
/*  are available. All data is deterministic and visually marked.      */
/* ------------------------------------------------------------------ */

const mockDeliverables: readonly PlanningDeliverable[] = [
  { id: 'DLV-01', description: 'Floor plan', status: 'COMPLETED', dueDate: '2026-09-05' },
  { id: 'DLV-02', description: 'Setup crew schedule', status: 'COMPLETED', dueDate: '2026-09-08' },
  { id: 'DLV-03', description: 'Stage florals', status: 'IN_PROGRESS', dueDate: '2026-09-10' },
  { id: 'DLV-04', description: 'Lobby installation', status: 'NOT_STARTED', dueDate: '2026-09-12' },
  { id: 'DLV-05', description: 'Way-finding signage', status: 'NOT_STARTED', dueDate: '2026-09-09' },
  { id: 'DLV-06', description: 'Stage banner print', status: 'BLOCKED', dueDate: '2026-09-09' },
  { id: 'DLV-07', description: 'Breakfast menu', status: 'COMPLETED', dueDate: '2026-09-01' },
  { id: 'DLV-08', description: 'Dietary tracking sheet', status: 'IN_PROGRESS', dueDate: '2026-09-10' },
  { id: 'DLV-09', description: 'Stage PA configuration', status: 'NOT_STARTED', dueDate: '2026-09-13' },
  { id: 'DLV-10', description: 'Wireless mic kit check', status: 'NOT_STARTED', dueDate: '2026-09-13' },
  { id: 'DLV-11', description: 'All-hands photography brief', status: 'COMPLETED', dueDate: '2026-09-05' },
  { id: 'DLV-12', description: 'Entry control roster', status: 'COMPLETED', dueDate: '2026-09-06' },
];

const mockServices: readonly PlanningService[] = [
  {
    id: 'S01', code: 'VEN', name: 'Venue preparation',
    timing: 'PRE_EVENT', status: 'CONFIRMED', provider: 'Acme internal',
    providerId: 'P-ACM', budget: 0, scheduleStart: '2026-09-13T07:00:00',
    scheduleEnd: '2026-09-13T18:00:00',
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-01' || d.id === 'DLV-02'),
    notes: 'Internal crew. Confirm power and WiFi availability.',
    dependencyIds: [], isFallback: true,
  },
  {
    id: 'S02', code: 'DEC', name: 'Decoration',
    timing: 'PRE_EVENT', status: 'ASSIGNED', provider: 'BloomCo Studio',
    providerId: 'P-BLM', budget: 8400, scheduleStart: '2026-09-13T09:00:00',
    scheduleEnd: '2026-09-13T17:00:00',
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-03' || d.id === 'DLV-04'),
    notes: 'Florals ordered. Confirm lobby dimensions.',
    dependencyIds: ['S01'], isFallback: true,
  },
  {
    id: 'S03', code: 'SIG', name: 'Signage and print',
    timing: 'PRE_EVENT', status: 'NOT_ASSIGNED', provider: null,
    providerId: null, budget: null, scheduleStart: null, scheduleEnd: null,
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-05' || d.id === 'DLV-06'),
    notes: null,
    dependencyIds: ['S01'], isFallback: true,
  },
  {
    id: 'S04', code: 'REG', name: 'Registration desk',
    timing: 'PRE_EVENT', status: 'NOT_ASSIGNED', provider: null,
    providerId: null, budget: null, scheduleStart: null, scheduleEnd: null,
    deliverables: [],
    notes: null,
    dependencyIds: ['S03', 'S01'], isFallback: true,
  },
  {
    id: 'S05', code: 'CAT', name: 'Catering',
    timing: 'HYBRID', status: 'ASSIGNED', provider: 'Rosa Catering',
    providerId: 'P-RSA', budget: 32100, scheduleStart: '2026-09-14T07:00:00',
    scheduleEnd: '2026-09-16T14:00:00',
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-07' || d.id === 'DLV-08'),
    notes: 'Headcount estimate: 420. Dietary restrictions being collected.',
    dependencyIds: ['S01'], isFallback: true,
  },
  {
    id: 'S06', code: 'AV', name: 'Audio and visual',
    timing: 'EVENT_DAY', status: 'BLOCKED', provider: 'SoundPro Audio',
    providerId: 'P-SND', budget: 18200, scheduleStart: '2026-09-14T06:00:00',
    scheduleEnd: '2026-09-16T18:00:00',
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-09' || d.id === 'DLV-10'),
    notes: 'Projector inventory conflict. Needs planner approval.',
    dependencyIds: ['S01'], isFallback: true,
  },
  {
    id: 'S07', code: 'PHO', name: 'Photography',
    timing: 'EVENT_DAY', status: 'ASSIGNED', provider: 'LensWorks',
    providerId: 'P-LNS', budget: 6800, scheduleStart: '2026-09-14T08:00:00',
    scheduleEnd: '2026-09-16T18:00:00',
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-11'),
    notes: 'Roving coverage. Post delivery 14-day SLA.',
    dependencyIds: ['S01', 'S06'], isFallback: true,
  },
  {
    id: 'S08', code: 'SEC', name: 'Security',
    timing: 'EVENT_DAY', status: 'CONFIRMED', provider: 'SafeGuard',
    providerId: 'P-SFG', budget: 4200, scheduleStart: '2026-09-14T06:00:00',
    scheduleEnd: '2026-09-16T22:00:00',
    deliverables: mockDeliverables.filter((d) => d.id === 'DLV-12'),
    notes: '6 staff confirmed. Entry control + overnight watch.',
    dependencyIds: ['S01'], isFallback: true,
  },
  {
    id: 'S09', code: 'TRA', name: 'Transportation',
    timing: 'EVENT_DAY', status: 'NOT_ASSIGNED', provider: null,
    providerId: null, budget: null, scheduleStart: null, scheduleEnd: null,
    deliverables: [],
    notes: null,
    dependencyIds: ['S01'], isFallback: true,
  },
  {
    id: 'S10', code: 'CLN', name: 'Cleanup',
    timing: 'POST_EVENT', status: 'ASSIGNED', provider: 'BloomCo Studio',
    providerId: 'P-BLM', budget: 2400, scheduleStart: '2026-09-16T16:00:00',
    scheduleEnd: '2026-09-16T22:00:00',
    deliverables: [],
    notes: 'Same crew as decoration. Coordinate haul-out.',
    dependencyIds: ['S02', 'S05', 'S06'], isFallback: true,
  },
  {
    id: 'S11', code: 'PDL', name: 'Photo delivery',
    timing: 'POST_EVENT', status: 'ASSIGNED', provider: 'LensWorks',
    providerId: 'P-LNS', budget: 0, scheduleStart: '2026-09-17T00:00:00',
    scheduleEnd: '2026-10-01T00:00:00',
    deliverables: [],
    notes: '14-day SLA.',
    dependencyIds: ['S07'], isFallback: true,
  },
  {
    id: 'S12', code: 'SUR', name: 'Attendee survey',
    timing: 'POST_EVENT', status: 'ASSIGNED', provider: 'Acme internal',
    providerId: 'P-ACM', budget: 0, scheduleStart: '2026-09-17T09:00:00',
    scheduleEnd: '2026-09-24T17:00:00',
    deliverables: [],
    notes: 'Draft survey ready. Distribution list pending.',
    dependencyIds: ['S04'], isFallback: true,
  },
];

const mockDependencies: readonly PlanningDependency[] = [
  { id: 'DEP-01', upstreamServiceId: 'S01', downstreamServiceId: 'S02', dependencyType: 'FS', isBlocking: false, lagDays: 0 },
  { id: 'DEP-02', upstreamServiceId: 'S01', downstreamServiceId: 'S03', dependencyType: 'FS', isBlocking: false, lagDays: 0 },
  { id: 'DEP-03', upstreamServiceId: 'S03', downstreamServiceId: 'S04', dependencyType: 'FS', isBlocking: false, lagDays: 0 },
  { id: 'DEP-04', upstreamServiceId: 'S01', downstreamServiceId: 'S05', dependencyType: 'FS', isBlocking: false, lagDays: 1 },
  { id: 'DEP-05', upstreamServiceId: 'S01', downstreamServiceId: 'S06', dependencyType: 'FS', isBlocking: false, lagDays: 1 },
  { id: 'DEP-06', upstreamServiceId: 'S06', downstreamServiceId: 'S07', dependencyType: 'FS', isBlocking: true, lagDays: 0 },
  { id: 'DEP-07', upstreamServiceId: 'S01', downstreamServiceId: 'S08', dependencyType: 'FS', isBlocking: false, lagDays: 1 },
  { id: 'DEP-08', upstreamServiceId: 'S02', downstreamServiceId: 'S10', dependencyType: 'FS', isBlocking: false, lagDays: 0 },
  { id: 'DEP-09', upstreamServiceId: 'S05', downstreamServiceId: 'S10', dependencyType: 'FS', isBlocking: false, lagDays: 0 },
  { id: 'DEP-10', upstreamServiceId: 'S06', downstreamServiceId: 'S10', dependencyType: 'FS', isBlocking: false, lagDays: 0 },
  { id: 'DEP-11', upstreamServiceId: 'S07', downstreamServiceId: 'S11', dependencyType: 'FS', isBlocking: false, lagDays: 1 },
  { id: 'DEP-12', upstreamServiceId: 'S04', downstreamServiceId: 'S12', dependencyType: 'FS', isBlocking: false, lagDays: 1 },
];

const mockBudgetLines: readonly BudgetLine[] = [
  { serviceId: 'S01', serviceName: 'Venue preparation', planned: 0, actual: 0, variance: 0 },
  { serviceId: 'S02', serviceName: 'Decoration', planned: 8400, actual: 8200, variance: -200 },
  { serviceId: 'S03', serviceName: 'Signage and print', planned: 0, actual: 0, variance: 0 },
  { serviceId: 'S05', serviceName: 'Catering', planned: 32100, actual: 32000, variance: -100 },
  { serviceId: 'S06', serviceName: 'Audio and visual', planned: 18200, actual: 18200, variance: 0 },
  { serviceId: 'S07', serviceName: 'Photography', planned: 6800, actual: 6800, variance: 0 },
  { serviceId: 'S08', serviceName: 'Security', planned: 4200, actual: 4200, variance: 0 },
  { serviceId: 'S10', serviceName: 'Cleanup', planned: 2400, actual: 0, variance: -2400 },
  { serviceId: 'S12', serviceName: 'Attendee survey', planned: 0, actual: 0, variance: 0 },
];

const mockRisks: readonly PlanningRisk[] = [
  { id: 'RSK-01', category: 'unassigned', description: 'Signage and print has no provider assigned.', severity: 'medium', relatedServiceIds: ['S03'], suggestedAction: 'Assign a print vendor or confirm with internal marketing.' },
  { id: 'RSK-02', category: 'unassigned', description: 'Registration desk has no provider assigned.', severity: 'medium', relatedServiceIds: ['S04'], suggestedAction: 'Staff registration internally or hire an event staffing agency.' },
  { id: 'RSK-03', category: 'unassigned', description: 'Transportation has no provider assigned.', severity: 'high', relatedServiceIds: ['S09'], suggestedAction: 'Contact City Shuttle Co. for a quote. 22 days to event.' },
  { id: 'RSK-04', category: 'blocked_service', description: 'Audio/Visual is blocked due to projector inventory conflict.', severity: 'high', relatedServiceIds: ['S06'], suggestedAction: 'Re-quote second projector or reassign to alternate provider.' },
  { id: 'RSK-05', category: 'dependency_gap', description: 'Photography depends on blocked Audio/Visual (DEP-06 blocking).', severity: 'high', relatedServiceIds: ['S07', 'S06'], suggestedAction: 'Resolve A/V blocker first. Photography cannot proceed without PA setup confirmed.' },
  { id: 'RSK-06', category: 'budget_gap', description: 'Signage, registration, transportation have no budget allocated.', severity: 'medium', relatedServiceIds: ['S03', 'S04', 'S09'], suggestedAction: 'Allocate budget against remaining $11,900.' },
  { id: 'RSK-07', category: 'missing_provider', description: '3 services lack provider assignment.', severity: 'medium', relatedServiceIds: ['S03', 'S04', 'S09'], suggestedAction: 'Use provider directory to assign vendors.' },
];

const mockReviewItems: readonly BlueprintReviewItem[] = [
  { id: 'REV-01', label: 'Required services defined', passed: true, detail: '12 services defined across 4 timing classes.' },
  { id: 'REV-02', label: 'All services have timing class', passed: true, detail: 'All 12 services have a timing class assigned.' },
  { id: 'REV-03', label: 'Dependencies wired', passed: true, detail: '12 dependency edges defined, no cycles detected.' },
  { id: 'REV-04', label: 'Providers assigned', passed: false, detail: '3 services still unassigned: Signage, Registration, Transportation.' },
  { id: 'REV-05', label: 'Budget allocated', passed: false, detail: '3 services have no budget: Signage, Registration, Transportation.' },
  { id: 'REV-06', label: 'Deliverables listed', passed: false, detail: '4 services have no deliverables: Registration, Cleanup, Photo delivery, Survey.' },
  { id: 'REV-07', label: 'Risks assessed', passed: true, detail: '7 risks identified and documented.' },
  { id: 'REV-08', label: 'No blocking dependencies on unassigned services', passed: false, detail: 'Audio/Visual is blocked. Photography is transitively impacted.' },
];

let serviceIdCounter = 13;

export class MockBlueprintService {
  getServices(): readonly PlanningService[] {
    return mockServices;
  }

  getService(serviceId: string): PlanningService | undefined {
    return mockServices.find((s) => s.id === serviceId);
  }

  getServicesByTiming(timing: string): readonly PlanningService[] {
    return mockServices.filter((s) => s.timing === timing);
  }

  addService(partial: Partial<PlanningService> & { readonly name: string; readonly timing: PlanningService['timing'] }): PlanningService {
    const id = `S${String(serviceIdCounter++).padStart(2, '0')}`;
    const service: PlanningService = {
      id,
      code: partial.name.substring(0, 3).toUpperCase(),
      name: partial.name,
      timing: partial.timing,
      status: 'NOT_ASSIGNED',
      provider: partial.provider ?? null,
      providerId: partial.providerId ?? null,
      budget: partial.budget ?? null,
      scheduleStart: partial.scheduleStart ?? null,
      scheduleEnd: partial.scheduleEnd ?? null,
      deliverables: partial.deliverables ?? [],
      notes: partial.notes ?? null,
      dependencyIds: partial.dependencyIds ?? [],
      isFallback: true,
    };
    return service;
  }

  getDependencies(): readonly PlanningDependency[] {
    return mockDependencies;
  }

  getDependenciesForService(serviceId: string): readonly PlanningDependency[] {
    return mockDependencies.filter(
      (d) => d.upstreamServiceId === serviceId || d.downstreamServiceId === serviceId
    );
  }

  addDependency(partial: Omit<PlanningDependency, 'id'>): PlanningDependency {
    return {
      ...partial,
      id: `DEP-${mockDependencies.length + 1}`,
    };
  }

  getBudgetLines(): readonly BudgetLine[] {
    return mockBudgetLines;
  }

  getRisks(): readonly PlanningRisk[] {
    return mockRisks;
  }

  getReviewItems(): readonly BlueprintReviewItem[] {
    return mockReviewItems;
  }

  getDeliverables(): readonly PlanningDeliverable[] {
    return mockDeliverables;
  }

  checkAllReviewPassed(): boolean {
    return mockReviewItems.every((item) => item.passed);
  }
}

export const mockBlueprintService = new MockBlueprintService();
