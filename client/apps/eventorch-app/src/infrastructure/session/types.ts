import type { AuthTokens, Employee } from "@/infrastructure/auth-types";

/** One organization the signed-in identity belongs to (for the org switcher). */
export interface MembershipSummary {
  organizationId: string;
  name: string | null;
  slug: string | null;
  orgRole: string;
}

/**
 * Stored in __evt_meta cookie — HMAC-SHA256 signed. Org role and claims are the
 * caller's standing in the ACTIVE organization, resolved by the backend; the
 * frontend never synthesizes them.
 */
export interface SessionMeta {
  id: string;
  fullName: string;
  email: string;
  organizationId: string | null;
  organizationName: string | null;
  orgRole: string | null;
  claims: string[];
  memberships: MembershipSummary[];
  onboardingCompleted: boolean;
  userType: string | null;
  exp: number; // Unix seconds
}

/** Session shape returned by GET /api/auth/token and consumed by useSession() */
export interface AppSession {
  user: {
    id: string;
    employee: Employee;
    organizationId: string | null;
    organizationName: string | null;
    orgRole: string | null;
    claims: string[];
    memberships: MembershipSummary[];
    onboardingCompleted: boolean;
    userType: string | null;
  };
  tokens: Pick<AuthTokens, "accessToken">;
  expires: string;
}

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

export interface UseSessionReturn {
  data: AppSession | null;
  status: SessionStatus;
  /** Re-fetches /api/auth/token and updates the context. Call after setting session cookies. */
  refresh: () => Promise<void>;
}

/** Only the refresh token crosses the session boundary; metadata is resolved by the backend. */
export interface SetSessionBody {
  tokens: {
    refreshToken: string;
  };
}

/** Response from GET /api/auth/token */
export interface TokenResponse {
  accessToken: string;
  expiresAt: number;
  user: AppSession["user"];
  expires: string;
}
