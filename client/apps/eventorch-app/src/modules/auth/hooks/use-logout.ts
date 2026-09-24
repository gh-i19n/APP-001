import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { tokenManager } from "@/lib/http/token-manager";
import { bffClient } from "@/lib/http/bff-client";
import { useSession } from "@/lib/session";
import { useAuthStore } from "../stores/auth-store";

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
