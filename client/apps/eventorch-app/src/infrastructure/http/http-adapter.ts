import http from "@/infrastructure/http/httpConfig";
import { isAxiosError } from "axios";

export class HttpAdapter {
  private buildQueryString(query: QueryParameters): string {
    if (Object.keys(query).length === 0) return "";

    return Object.entries(query)
      .map(
        ([key, value]) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
      )
      .join("&");
  }

  private async handleRequest<T>(
    requestFunction: () => Promise<{ data: T; status: number }>,
  ): Promise<HttpResponse<T> | undefined> {
    try {
      const response = await requestFunction();
      return { data: response.data, status: response.status };
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        return { data: err.response.data as T, status: err.response.status };
      }
      throw err;
    }
  }

  async get<T>(
    endpoint: string,
    query: QueryParameters = {},
    headers?: HttpHeaders,
  ): Promise<HttpResponse<T> | undefined> {
    const queryString = this.buildQueryString(query);
    const url = queryString ? `${endpoint}?${queryString}` : endpoint;
    return this.handleRequest<T>(() => http.get(url, { headers }));
  }

  async post<T>(
    url: string,
    data: unknown,
    headers?: HttpHeaders,
  ): Promise<HttpResponse<T> | undefined> {
    return this.handleRequest<T>(() => http.post(url, data, { headers }));
  }

  async patch<T>(
    url: string,
    data?: unknown,
    headers?: HttpHeaders,
  ): Promise<HttpResponse<T> | undefined> {
    return this.handleRequest<T>(() => http.patch(url, data, { headers }));
  }

  async put<T>(
    url: string,
    data?: unknown,
    headers?: HttpHeaders,
  ): Promise<HttpResponse<T> | undefined> {
    return this.handleRequest<T>(() => http.put(url, data, { headers }));
  }

  async delete<T>(
    url: string,
    data?: unknown,
    headers?: HttpHeaders,
  ): Promise<HttpResponse<T> | undefined> {
    return this.handleRequest<T>(() => http.delete(url, { data, headers }));
  }

  async getBlob(endpoint: string, query: QueryParameters = {}): Promise<Blob> {
    const queryString = this.buildQueryString(query);
    const url = queryString ? `${endpoint}?${queryString}` : endpoint;
    const response = await http.get(url, { responseType: "blob" });
    return response.data as Blob;
  }
}

export const httpClient = new HttpAdapter();
