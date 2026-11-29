import { useRouter } from "next/navigation";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import { useSession } from "@/lib/session";
import { AuthService } from "./auth.service";
import { useAuthStore } from "@/modules/auth";
import type {
  LoginPayload,
  PasswordResetConfirmPayload,
  PasswordResetRequestPayload,
  RegisterOrganizationPayload,
} from "../types";
import { establishSession } from "../hooks/establish-connection";
import { requiredPublicEnv } from "@/lib/env";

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

function safeLoginReturnPath(): string | null {
  if (typeof window === "undefined") return null;
  const returnTo = new URLSearchParams(window.location.search).get("returnTo");
  return returnTo?.startsWith("/") && !returnTo.startsWith("//")
    ? returnTo
    : null;
}

export function useLoginMutation() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const { refresh } = useSession();

  return useServiceMutation(
    (service, data: LoginPayload) => service.login(data),
    {
      onSuccess: async (response) => {
        await establishSession(response);
        setUser(response.user);
        await refresh();
        const userType = response.user.userType;
        if (!response.user.onboardingCompleted) {
          router.push("/choose-role");
        } else if (userType === "CLIENT") {
          window.location.href = PORTAL_URL;
        } else if (userType === "VENDOR") {
          window.location.href = VENDOR_URL;
        } else {
          router.push(safeLoginReturnPath() ?? "/events");
        }
      },
    },
  );
}

/**
 * Sends the "email me a reset link" request. No session work happens on
 * success — the caller just switches its view to the "check your email" state.
 */
export function useRequestPasswordResetMutation() {
  return useServiceMutation((service, data: PasswordResetRequestPayload) =>
    service.requestPasswordReset(data),
  );
}

/** Submits the new password with the emailed token; the view shows the outcome. */
export function useConfirmPasswordResetMutation() {
  return useServiceMutation((service, data: PasswordResetConfirmPayload) =>
    service.confirmPasswordReset(data),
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
        await establishSession(response);
        setUser(response.user);
        await refresh();
        router.push("/choose-role");
      },
    },
  );
}
