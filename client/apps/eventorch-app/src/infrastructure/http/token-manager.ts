import { bffClient } from "@/infrastructure/http/bff-client";
import { type CachedToken } from "@/infrastructure/http/types";

class TokenManager {
  private cache: CachedToken | null = null;
  private pendingRequest: Promise<string | null> | null = null;
  private pendingRefreshRequest: Promise<string | null> | null = null;
  private readonly REFRESH_BUFFER = 60 * 1000;

  async getAccessToken(): Promise<string | null> {
    if (this.cache && this.isTokenValid()) return this.cache.accessToken;

    if (this.pendingRequest) return this.pendingRequest;

    this.pendingRequest = this.fetchAccessToken();
    try {
      return await this.pendingRequest;
    } finally {
      this.pendingRequest = null;
    }
  }

  private isTokenValid(): boolean {
    if (!this.cache) return false;
    return Date.now() < this.cache.expiresAt - this.REFRESH_BUFFER;
  }

  private async fetchAccessToken(): Promise<string | null> {
    try {
      const json = await bffClient.get<{
        accessToken: string;
        expiresAt: number;
      }>("auth/token");
      if (!json) {
        this.invalidate();
        return null;
      }
      const accessToken = json.accessToken as string;
      const expiresAt = (json.expiresAt as number) * 1000;
      if (!accessToken || !Number.isFinite(expiresAt)) {
        this.invalidate();
        return null;
      }
      this.cache = { accessToken, expiresAt };
      return accessToken;
    } catch {
      this.invalidate();
      return null;
    }
  }

  async refreshAccessToken(): Promise<string | null> {
    if (this.pendingRefreshRequest) return this.pendingRefreshRequest;

    this.pendingRefreshRequest = this.fetchRefreshedAccessToken();
    try {
      return await this.pendingRefreshRequest;
    } finally {
      this.pendingRefreshRequest = null;
    }
  }

  private async fetchRefreshedAccessToken(): Promise<string | null> {
    try {
      const json = await bffClient.post<{
        accessToken: string;
        expiresAt: number;
      }>("auth/refresh");
      if (!json) {
        this.invalidate();
        return null;
      }
      const accessToken = json.accessToken as string;
      const expiresAt = (json.expiresAt as number) * 1000;
      if (!accessToken || !Number.isFinite(expiresAt)) {
        this.invalidate();
        return null;
      }
      this.cache = { accessToken, expiresAt };
      return accessToken;
    } catch {
      this.invalidate();
      return null;
    }
  }

  invalidate(): void {
    this.cache = null;
    this.pendingRequest = null;
    this.pendingRefreshRequest = null;
  }

  setToken(accessToken: string, expiresAt: number): void {
    this.cache = { accessToken, expiresAt };
  }
}

export const tokenManager = new TokenManager();
