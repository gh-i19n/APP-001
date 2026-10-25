import { establishSession } from "@/features/authentication/hooks/establish-connection";
import { useAuthStore } from "@/features/authentication/index";
import { AuthService } from "@/features/authentication/services/auth.service";
import type {
  LoginPayload,
  RegisterOrganizationPayload,
} from "@/features/authentication/types/index";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import { useSession } from "@/infrastructure/session/index";
import { requiredPublicEnv } from "@eventorch/config/public-environment";
import { useRouter } from "next/navigation";

const PORTAL_URL = requiredPublicEnv(
  "NEXT_PUBLIC_PORTAL_URL",
  process.env.NEXT_PUBLIC_PORTAL_URL,
);
const VENDOR_URL = requiredPublicEnv(
  "NEXT_PUBLIC_VENDOR_URL",
  process.env.NEXT_PUBLIC_VENDOR_URL,
);

const { useServiceMutation } = createServiceHooks<AuthService>(
  dependencies.AUTH_SERVICE,
);

export class AccountCreatedSessionError extends Error {
  constructor() {
    super(
      "Your organization was created, but sign-in could not finish. Sign in with the account you just made.",
    );
  }
}

function safeLoginReturnPath(): string | null {
  if (typeof window === "undefined") return null;
  const returnTo = new URLSearchParams(window.location.search).get("returnTo");
  if (
    !returnTo?.startsWith("/") ||
    returnTo.startsWith("//") ||
    returnTo.includes("\\")
  )
    return null;
  try {
    const destination = new URL(returnTo, window.location.origin);
    return destination.origin === window.location.origin
      ? `${destination.pathname}${destination.search}${destination.hash}`
      : null;
  } catch {
    return null;
  }
}

export function useLoginMutation() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const { refresh } = useSession();

  return useServiceMutation(
    (service, data: LoginPayload) => service.login(data),
    {
      onSuccess: async (response) => {
        try {
          await establishSession(response);
        } catch {
          throw new Error(
            "Your credentials were accepted, but the workspace session could not start. Try signing in again.",
          );
        }
        setUser(response.user);
        await refresh();
        const userType = response.user.userType;
        if (
          !response.user.onboardingCompleted &&
          userType !== "CLIENT" &&
          userType !== "SUPPLIER" &&
          userType !== "VENDOR"
        ) {
          router.replace("/setup");
        } else if (userType === "CLIENT") {
          window.location.href = PORTAL_URL;
        } else if (userType === "SUPPLIER" || userType === "VENDOR") {
          window.location.href = VENDOR_URL;
        } else {
          router.replace(safeLoginReturnPath() ?? "/events");
        }
      },
    },
  );
}

export function useRegisterMutation() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const { refresh } = useSession();

  return useServiceMutation(
    (service, data: RegisterOrganizationPayload) => service.register(data),
    {
      onSuccess: async (response) => {
        try {
          await establishSession(response);
        } catch {
          throw new AccountCreatedSessionError();
        }
        setUser(response.user);
        await refresh();
        router.replace("/setup");
      },
    },
  );
}

export function useRequestPasswordResetMutation() {
  return useServiceMutation((service, email: string) =>
    service.requestPasswordReset(email),
  );
}

export function useResetPasswordMutation() {
  return useServiceMutation(
    (service, data: { token: string; password: string }) =>
      service.resetPassword(data.token, data.password),
  );
}
