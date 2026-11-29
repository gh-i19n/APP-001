import { AxiosError } from "axios";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { AuthRequestError } from "./auth.service";

type AuthContext =
  | "login"
  | "register"
  | "refresh"
  | "logout"
  | "forgotPassword"
  | "resetPassword";

const STATUS_MESSAGES: Record<AuthContext, Partial<Record<number, string>>> = {
  login: {
    400: "Invalid credentials. Please check your email and password.",
    401: "Invalid email or password.",
    403: "Your account cannot access this workspace.",
    404: "No account found with this email address.",
    429: "Too many login attempts. Please wait a moment and try again.",
  },
  register: {
    400: "Please check the registration details and try again.",
    409: "An account with this email already exists.",
  },
  refresh: {
    401: "Your session has expired. Please sign in again.",
  },
  logout: {
    400: "Unable to sign out cleanly. Your local session was cleared.",
  },
  forgotPassword: {
    400: "Enter a valid email address.",
    429: "Too many requests. Please wait a moment and try again.",
  },
  resetPassword: {
    // The backend also uses 400 for a too-short password, but the form's own
    // validation blocks that before submit, so a 400 here means a dead link.
    400: "This reset link is invalid or has expired. Request a new one.",
  },
};

export const getAuthErrorMessage = (
  error: unknown,
  context: AuthContext,
): string => {
  // Status can come from a raw Axios error or from an AuthRequestError the
  // service throws after HttpAdapter resolved a non-success response.
  const status =
    error instanceof AxiosError
      ? error.response?.status
      : error instanceof AuthRequestError
        ? error.status
        : undefined;
  const contextMessages = STATUS_MESSAGES[context];
  if (status !== undefined && contextMessages[status]) {
    return contextMessages[status]!;
  }
  return getApiErrorMessage(
    error,
    "An unexpected error occurred. Please try again.",
  );
};
