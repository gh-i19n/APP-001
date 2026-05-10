import { AxiosError } from 'axios';
import { getApiErrorMessage } from '@/lib/tools/api-error-message';

type AuthContext =
  | 'login'
  | 'register'
  | 'refresh'
  | 'logout';

const STATUS_MESSAGES: Record<AuthContext, Partial<Record<number, string>>> = {
  login: {
    400: 'Invalid credentials. Please check your email and password.',
    401: 'Invalid email or password.',
    403: 'Your account cannot access this workspace.',
    404: 'No account found with this email address.',
    429: 'Too many login attempts. Please wait a moment and try again.',
  },
  register: {
    400: 'Please check the registration details and try again.',
    409: 'An account with this email already exists.',
  },
  refresh: {
    401: 'Your session has expired. Please sign in again.',
  },
  logout: {
    400: 'Unable to sign out cleanly. Your local session was cleared.',
  },
};

export const getAuthErrorMessage = (
  error: unknown,
  context: AuthContext
): string => {
  if (error instanceof AxiosError) {
    const status = error.response?.status;
    const contextMessages = STATUS_MESSAGES[context];
    if (status !== undefined && contextMessages[status]) {
      return contextMessages[status]!;
    }
  }
  return getApiErrorMessage(
    error,
    'An unexpected error occurred. Please try again.'
  );
};
