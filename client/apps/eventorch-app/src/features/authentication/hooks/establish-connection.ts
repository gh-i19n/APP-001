import type { AuthenticationResponse } from "@/features/authentication/index";
import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import type { SetSessionBody } from "@/infrastructure/session/index";

export async function establishSession(
  response: AuthenticationResponse,
): Promise<void> {
  const body: SetSessionBody = {
    tokens: { refreshToken: response.refreshToken },
  };
  const session = await bffClient.post<{
    accessToken: string;
    expiresAt: number;
  }>("auth/session", body);
  tokenManager.setToken(session.accessToken, session.expiresAt * 1000);
}
