import type { Employee, AuthTokens, Role } from "@/lib/auth-types";

/** Stored in __evt_meta cookie — HMAC-SHA256 signed */
export interface SessionMeta {
  id: string;
  fullName: string;
  email: string;
  role: { id: string; name: string };
  permissions: string[];
  onboardingCompleted: boolean;
  userType: string | null;
  exp: number; // Unix seconds
}

/** Session shape returned by GET /api/auth/token and consumed by useSession() */
export interface AppSession {
  user: {
    id: string;
    employee: Employee;
    role: Role;
    permissions: string[];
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

/** Body sent to POST /api/auth/session after a successful login */
export interface SetSessionBody {
  employee: {
    id: string;
    fullName: string;
    email: string;
    role: { id: string; name: string };
    onboardingCompleted: boolean;
    userType?: string | null;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
  permissions: string[];
}

/** Response from GET /api/auth/token */
export interface TokenResponse {
  accessToken: string;
  expiresAt: number;
  user: AppSession["user"];
  expires: string;
}
