import { AuthenticationResponse } from "@/modules/auth";
import { SetSessionBody } from "@/lib/session";
import { tokenManager } from "@/lib/http/token-manager";
import { bffClient } from "@/lib/http/bff-client";

export async function establishSession(
  response: AuthenticationResponse,
): Promise<void> {
  const isAdmin = response.user.role === "ORG_ADMIN";
  const body: SetSessionBody = {
    employee: {
      id: response.user.id,
      fullName: `${response.user.firstName} ${response.user.lastName}`,
      email: response.user.email,
      role: isAdmin
        ? { id: "org_admin", name: "Administrator" }
        : { id: "org_member", name: "Member" },
      onboardingCompleted: response.user.onboardingCompleted ?? false,
      userType: response.user.userType ?? null,
    },
    tokens: {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
    permissions: isAdmin ? ["*"] : ["read"],
  };

  await bffClient.post("auth/session", body);

  tokenManager.setToken(
    response.accessToken,
    Date.now() + response.expiresIn * 1000,
  );
}
