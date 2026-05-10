export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface Role {
  id: string;
  name: string;
}

export interface Employee {
  id: string;
  fullName: string;
  email: string;
}
