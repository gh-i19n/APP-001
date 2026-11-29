import { HttpAdapter } from "@/lib/http/http-adapter";
import type {
  ApiResponse,
  AuthenticationResponse,
  LoginPayload,
  PasswordResetConfirmPayload,
  PasswordResetRequestPayload,
  RegisterOrganizationPayload,
} from "../types";

const unwrapAuthResponse = (
  response: ApiResponse<AuthenticationResponse> | undefined,
): AuthenticationResponse => {
  if (response?.status === "success" && response.data) {
    return response.data;
  }

  throw new Error(response?.message ?? "Authentication request failed.");
};

/**
 * A failed auth request that carries its HTTP status, so
 * `getAuthErrorMessage` can choose status-specific copy (e.g. 400 → "link
 * expired") the same way it does for raw Axios errors.
 */
export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status: number | undefined,
  ) {
    super(message);
    this.name = "AuthRequestError";
  }
}

/**
 * Throws unless the backend answered with `status: "success"`. Needed because
 * `HttpAdapter` resolves (rather than rejects) on 4xx/5xx responses — without
 * this check a rejected request would look like a success to React Query.
 */
const assertSuccess = (
  response: { data: ApiResponse<null>; status: number } | undefined,
): void => {
  if (response?.data?.status === "success") return;
  throw new AuthRequestError(
    response?.data?.message ?? "Request failed.",
    response?.status,
  );
};

export class AuthService {
  constructor(private readonly http: HttpAdapter) {}

  async login(payload: LoginPayload): Promise<AuthenticationResponse> {
    const response = await this.http.post<ApiResponse<AuthenticationResponse>>(
      "/api/v1/authentication/login",
      payload,
    );
    return unwrapAuthResponse(response?.data);
  }

  async register(
    payload: RegisterOrganizationPayload,
  ): Promise<AuthenticationResponse> {
    const response = await this.http.post<ApiResponse<AuthenticationResponse>>(
      "/api/v1/authentication/register",
      payload,
    );
    return unwrapAuthResponse(response?.data);
  }

  async refresh(refreshToken: string): Promise<AuthenticationResponse> {
    const response = await this.http.post<ApiResponse<AuthenticationResponse>>(
      "/api/v1/authentication/refresh",
      { refreshToken },
    );
    return unwrapAuthResponse(response?.data);
  }

  /**
   * Asks the backend to email a reset link. The backend answers the same way
   * whether or not the email has an account, so success here only means
   * "request accepted", never "account exists".
   */
  async requestPasswordReset(
    payload: PasswordResetRequestPayload,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<null>>(
      "/api/v1/authentication/password-reset/request",
      payload,
    );
    assertSuccess(response);
  }

  /** Redeems the emailed token for a new password; rejects with 400 for a dead link. */
  async confirmPasswordReset(
    payload: PasswordResetConfirmPayload,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<null>>(
      "/api/v1/authentication/password-reset/confirm",
      payload,
    );
    assertSuccess(response);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.http.post<ApiResponse<null>>("/api/v1/authentication/logout", {
      refreshToken,
    });
  }
}
