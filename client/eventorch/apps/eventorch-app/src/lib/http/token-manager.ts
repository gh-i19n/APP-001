import { type CachedToken } from './types';

class TokenManager {
  private cache: CachedToken | null = null;
  private pendingRequest: Promise<string | null> | null = null;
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
      const res = await fetch('/api/auth/token', { cache: 'no-store' });
      if (!res.ok) {
        this.invalidate();
        return null;
      }
      const json = await res.json();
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
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        cache: 'no-store',
      });
      if (!res.ok) {
        this.invalidate();
        return null;
      }
      const json = await res.json();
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
  }

  setToken(accessToken: string, expiresAt: number): void {
    this.cache = { accessToken, expiresAt };
  }
}

export const tokenManager = new TokenManager();
