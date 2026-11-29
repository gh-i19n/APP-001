export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** Transitional alias of orgRole (active org). Prefer AuthenticationResponse.orgRole. */
  role: string | null;
  onboardingCompleted: boolean;
  userType: string | null;
}

export interface ActiveOrganization {
  id: string;
  name: string | null;
  slug: string | null;
}

export interface MembershipSummary {
  organizationId: string;
  name: string | null;
  slug: string | null;
  orgRole: string;
}

export interface AuthenticationResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthenticatedUser;
  activeOrganization: ActiveOrganization | null;
  orgRole: string | null;
  claims: string[];
  memberships: MembershipSummary[];
}

export interface LoginPayload {
  email: string;
  password: string;
}

/** Body of POST /authentication/password-reset/request. */
export interface PasswordResetRequestPayload {
  email: string;
}

/** Body of POST /authentication/password-reset/confirm. */
export interface PasswordResetConfirmPayload {
  token: string;
  newPassword: string;
}

export interface RegisterOrganizationPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationName: string;
}

export interface ApiResponse<T> {
  status: "success" | "error";
  message?: string;
  data?: T;
  errors?: unknown[];
  timestamp: string;
}

export interface AuthenticationState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthenticatedUser | null;
  expiresAt: number | null;
}

export type { SetSessionBody } from "@/infrastructure/session/index";
