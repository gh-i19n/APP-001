import { useAuthStore } from "@/features/authentication/stores/auth-store";
import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import { useSession } from "@/infrastructure/session/index";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

export function useLogout() {
  const clearUser = useAuthStore((state) => state.clearUser);
  const { refresh } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();

  return async () => {
    try {
      await bffClient.post("auth/logout");
    } finally {
      tokenManager.invalidate();
      clearUser();
      queryClient.clear();
      await refresh();
      router.replace("/login");
      router.refresh();
    }
  };
}
