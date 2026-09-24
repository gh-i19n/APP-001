import { useRouter } from "next/navigation";
import { tokenManager } from "@/lib/http/token-manager";
import { bffClient } from "@/lib/http/bff-client";
import { useSession } from "@/lib/session";
import { useAuthStore } from "../stores/auth-store";

export function useLogout() {
  const clearUser = useAuthStore((state) => state.clearUser);
  const { refresh } = useSession();
  const router = useRouter();

  return async () => {
    await bffClient.post("auth/logout");
    tokenManager.invalidate();
    clearUser();
    await refresh();
    router.replace("/login");
    router.refresh();
  };
}
