import { HttpAdapter } from '@/lib/http/http-adapter';
import type {
  ApiResponse,
  AuthenticationResponse,
  LoginPayload,
  RegisterOrganizationPayload,
} from '../types';

const unwrapAuthResponse = (
  response: ApiResponse<AuthenticationResponse> | undefined
): AuthenticationResponse => {
  if (response?.status === 'success' && response.data) {
    return response.data;
  }

  throw new Error(response?.message ?? 'Authentication request failed.');
};

export class AuthService {
  constructor(private readonly http: HttpAdapter) {}

  async login(payload: LoginPayload): Promise<AuthenticationResponse> {
    const response = await this.http.post<ApiResponse<AuthenticationResponse>>(
      '/api/v1/authentication/login',
      payload
    );
    return unwrapAuthResponse(response?.data);
  }

  async register(
    payload: RegisterOrganizationPayload
  ): Promise<AuthenticationResponse> {
    const response = await this.http.post<ApiResponse<AuthenticationResponse>>(
      '/api/v1/authentication/register',
      payload
    );
    return unwrapAuthResponse(response?.data);
  }

  async refresh(refreshToken: string): Promise<AuthenticationResponse> {
    const response = await this.http.post<ApiResponse<AuthenticationResponse>>(
      '/api/v1/authentication/refresh',
      { refreshToken }
    );
    return unwrapAuthResponse(response?.data);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.http.post<ApiResponse<null>>('/api/v1/authentication/logout', {
      refreshToken,
    });
  }
}
