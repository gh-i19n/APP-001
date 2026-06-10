import { useRouter } from "next/navigation";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import { useSession } from "@/lib/session";
import { AuthService } from "./auth.service";
import { useAuthStore } from "@/modules/auth";
import type { LoginPayload, RegisterOrganizationPayload } from "../types";
import { establishSession } from "../hooks/establish-connection";

const { useServiceMutation } = createServiceHooks<AuthService>(
  dependencies.AUTH_SERVICE,
);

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
        router.push(response.user.onboardingCompleted ? "/events" : "/setup");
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
        await establishSession(response);
        setUser(response.user);
        await refresh();
        router.push("/setup");
      },
    },
  );
}
