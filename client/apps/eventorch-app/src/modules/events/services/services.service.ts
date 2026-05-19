import { HttpAdapter } from '@/lib/http/http-adapter';
import type {
  ApiResponse,
  ServiceStatus,
  ServiceTiming,
} from '../types/orchestration';

export type ServiceDisplayTone = 'success' | 'warning' | 'danger' | 'info';

export interface ServiceDisplay {
  readonly label: string;
  readonly tone: ServiceDisplayTone;
  readonly summary: string;
  readonly action: string;
}

export interface ServiceApiItem {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly display: ServiceDisplay;
  readonly providerId: string | null;
  readonly providerName: string | null;
  readonly budgetPlanned: number | null;
  readonly budgetActual: number | null;
  readonly scheduleStart: string | null;
  readonly scheduleEnd: string | null;
  readonly notes: string | null;
  readonly deliverables: readonly DeliverableApiItem[];
  readonly createdBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DeliverableApiItem {
  readonly id: string;
  readonly serviceId: string;
  readonly description: string;
  readonly status: string;
  readonly dueDate: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateServicePayload {
  readonly name: string;
  readonly timing?: ServiceTiming;
  readonly providerId?: string | null;
  readonly providerName?: string;
  readonly budgetPlanned?: number | null;
  readonly scheduleStart?: string;
  readonly scheduleEnd?: string;
  readonly notes?: string;
  readonly deliverables?: readonly {
    readonly description: string;
    readonly status: string;
    readonly dueDate?: string | null;
  }[];
}

export type UpdateServicePayload = Partial<CreateServicePayload>;

export interface ChangeServiceStatusPayload {
  readonly status: string;
}

const unwrap = <T>(response: ApiResponse<T> | undefined, fallback: string): T => {
  if (response?.status === 'success' && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class ServicesService {
  constructor(private readonly http: HttpAdapter) {}

  async listByEvent(eventId: string): Promise<ServiceApiItem[]> {
    const response = await this.http.get<ApiResponse<ServiceApiItem[]>>(
      `/api/v1/events/${eventId}/services`,
    );
    return unwrap(response?.data, 'Unable to load services.');
  }

  async getById(eventId: string, serviceId: string): Promise<ServiceApiItem> {
    const response = await this.http.get<ApiResponse<ServiceApiItem>>(
      `/api/v1/events/${eventId}/services/${serviceId}`,
    );
    return unwrap(response?.data, 'Unable to load service.');
  }

  async create(eventId: string, payload: CreateServicePayload): Promise<ServiceApiItem> {
    const response = await this.http.post<ApiResponse<ServiceApiItem>>(
      `/api/v1/events/${eventId}/services`,
      payload,
    );
    return unwrap(response?.data, 'Unable to create service.');
  }

  async update(
    eventId: string,
    serviceId: string,
    payload: UpdateServicePayload,
  ): Promise<ServiceApiItem> {
    const response = await this.http.put<ApiResponse<ServiceApiItem>>(
      `/api/v1/events/${eventId}/services/${serviceId}`,
      payload,
    );
    return unwrap(response?.data, 'Unable to update service.');
  }

  async delete(eventId: string, serviceId: string): Promise<void> {
    await this.http.delete(`/api/v1/events/${eventId}/services/${serviceId}`);
  }

  async changeStatus(
    eventId: string,
    serviceId: string,
    payload: ChangeServiceStatusPayload,
  ): Promise<ServiceApiItem> {
    const response = await this.http.patch<ApiResponse<ServiceApiItem>>(
      `/api/v1/events/${eventId}/services/${serviceId}/status`,
      payload,
    );
    return unwrap(response?.data, 'Unable to change service status.');
  }
}
