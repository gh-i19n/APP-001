import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: string;
  readonly onboardingCompleted: boolean;
  readonly userType: string | null;
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
  readonly organization: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
  };
}

export interface UpdateUserProfileRequest {
  readonly firstName: string;
  readonly lastName: string;
}

const unwrap = <T>(response: ApiResponse<T> | undefined, msg: string): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? msg);
};

export class UserProfileService {
  constructor(private readonly http: HttpAdapter) {}

  async get(): Promise<UserProfile> {
    const response =
      await this.http.get<ApiResponse<UserProfile>>("/api/v1/users/me");
    return unwrap(response?.data, "Unable to load profile.");
  }

  async update(body: UpdateUserProfileRequest): Promise<UserProfile> {
    const response = await this.http.patch<ApiResponse<UserProfile>>(
      "/api/v1/users/me",
      body,
    );
    return unwrap(response?.data, "Unable to update profile.");
  }
}
