import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  EventDocumentDetail,
  EventDocumentDto,
} from "@eventorch/api/contracts/documents";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

function unwrap<T>(response: ApiResponse<T> | undefined, fallback: string): T {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? fallback);
}

export class DocumentsService {
  constructor(private readonly http: HttpAdapter) {}

  async list(eventId: string): Promise<readonly EventDocumentDto[]> {
    const response = await this.http.get<ApiResponse<EventDocumentDto[]>>(
      `/api/v1/events/${eventId}/documents`,
    );
    return unwrap(response?.data, "Unable to load documents.");
  }

  async getById(
    eventId: string,
    documentId: string,
  ): Promise<EventDocumentDetail> {
    const response = await this.http.get<ApiResponse<EventDocumentDetail>>(
      `/api/v1/events/${eventId}/documents/${documentId}`,
    );
    return unwrap(response?.data, "Unable to load the document.");
  }

  async getContentBlob(eventId: string, documentId: string): Promise<Blob> {
    return this.http.getBlob(
      `/api/v1/events/${eventId}/documents/${documentId}/content`,
    );
  }
}
