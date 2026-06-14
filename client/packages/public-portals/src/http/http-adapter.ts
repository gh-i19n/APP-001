import { isAxiosError } from "axios";
import http from "./http-config";

export interface HttpResponse<T> {
  readonly data: T;
  readonly status: number;
}

export class HttpAdapter {
  private async handleRequest<T>(
    requestFunction: () => Promise<{ data: T; status: number }>,
  ): Promise<HttpResponse<T> | undefined> {
    try {
      const response = await requestFunction();
      return { data: response.data, status: response.status };
    } catch (error) {
      if (isAxiosError(error) && error.response) {
        return {
          data: error.response.data as T,
          status: error.response.status,
        };
      }
      throw error;
    }
  }

  async get<T>(url: string): Promise<HttpResponse<T> | undefined> {
    return this.handleRequest<T>(() => http.get(url));
  }

  async getBlob(url: string): Promise<Blob> {
    const response = await http.get(url, { responseType: "blob" });
    return response.data as Blob;
  }

  async post<T>(
    url: string,
    data: unknown,
  ): Promise<HttpResponse<T> | undefined> {
    return this.handleRequest<T>(() => http.post(url, data));
  }
}
