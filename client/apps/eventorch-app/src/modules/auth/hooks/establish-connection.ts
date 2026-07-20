import { AuthenticationResponse } from "@/modules/auth";
import { SetSessionBody } from "@/lib/session";
import { tokenManager } from "@/lib/http/token-manager";
import { bffClient } from "@/lib/http/bff-client";

export async function establishSession(
  response: AuthenticationResponse,
): Promise<void> {
  // Org role and claims come straight from the backend for the ACTIVE org —
  // never synthesized on the client. This is what makes an admin at one org a
  // plain member at another.
  const body: SetSessionBody = {
    employee: {
      id: response.user.id,
      fullName: `${response.user.firstName} ${response.user.lastName}`,
      email: response.user.email,
      onboardingCompleted: response.user.onboardingCompleted ?? false,
      userType: response.user.userType ?? null,
    },
    tokens: {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
    organizationId: response.activeOrganization?.id ?? null,
    organizationName: response.activeOrganization?.name ?? null,
    orgRole: response.orgRole ?? null,
    claims: response.claims ?? [],
    memberships: response.memberships ?? [],
  };

  await bffClient.post("auth/session", body);

  tokenManager.setToken(
    response.accessToken,
    Date.now() + response.expiresIn * 1000,
  );
}
