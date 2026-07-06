export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  onboardingCompleted: boolean;
  userType: string | null;
}

export interface AuthenticationResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthenticatedUser;
}

export interface LoginPayload {
  email: string;
  password: string;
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

export interface SetSessionBody {
  employee: {
    id: string;
    fullName: string;
    email: string;
    role: { id: string; name: string };
    onboardingCompleted: boolean;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
  permissions: string[];
}
