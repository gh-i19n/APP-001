import type { AuthenticationResponse } from "@/modules/auth";
import type { SetSessionBody } from "@/lib/session";
import { tokenManager } from "@/lib/http/token-manager";
import { bffClient } from "@/lib/http/bff-client";

export async function establishSession(response: AuthenticationResponse): Promise<void> {
  const body: SetSessionBody = { tokens: { refreshToken: response.refreshToken } };
  const session = await bffClient.post<{ accessToken: string; expiresAt: number }>("auth/session", body);
  tokenManager.setToken(session.accessToken, session.expiresAt * 1000);
}
