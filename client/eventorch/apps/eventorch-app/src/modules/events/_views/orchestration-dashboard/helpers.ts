import type {
  EventBlueprint,
  OrchestratedService,
  ServiceStatus,
  ServiceTiming,
} from '../../types/orchestration';

export const statusTone: Record<
  ServiceStatus,
  'outline' | 'info' | 'success' | 'warning' | 'danger' | 'primary'
> = {
  NOT_ASSIGNED: 'outline',
  ASSIGNED: 'info',
  CONFIRMED: 'success',
  IN_PROGRESS: 'warning',
  BLOCKED: 'danger',
  COMPLETED: 'primary',
};

export const timingTone: Record<
  ServiceTiming,
  {
    readonly shell: string;
    readonly accent: string;
    readonly label: string;
  }
> = {
  PRE_EVENT: {
    shell: 'border-info-100 bg-info-50',
    accent: 'text-info',
    label: 'Setup before the event',
  },
  EVENT_DAY: {
    shell: 'border-warning-100 bg-warning-50',
    accent: 'text-warning',
    label: 'Live operational runtime',
  },
  HYBRID: {
    shell: 'border-primary-75 bg-primary-50',
    accent: 'text-primary',
    label: 'Spans setup and event day',
  },
  POST_EVENT: {
    shell: 'border-danger-100 bg-danger-50',
    accent: 'text-danger',
    label: 'Wrap-up and follow-through',
  },
};

export function countByStatus(
  services: readonly OrchestratedService[],
  status: ServiceStatus
): number {
  return services.filter((service) => service.status === status).length;
}

export function calculateReadiness(blueprint: EventBlueprint): number {
  if (blueprint.services.length === 0) {
    return 0;
  }

  const weighted = blueprint.services.reduce((score, service) => {
    if (service.status === 'COMPLETED') return score + 1;
    if (service.status === 'CONFIRMED') return score + 0.86;
    if (service.status === 'IN_PROGRESS') return score + 0.72;
    if (service.status === 'ASSIGNED') return score + 0.48;
    if (service.status === 'BLOCKED') return score + 0.12;
    return score;
  }, 0);

  return Math.round((weighted / blueprint.services.length) * 100);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(value);
}
