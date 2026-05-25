import { useRouter } from 'next/navigation';
import { tokenManager } from '@/lib/http/token-manager';
import { useSession } from '@/lib/session';
import { useAuthStore } from '../stores/auth-store';

export function useLogout() {
  const clearUser = useAuthStore((state) => state.clearUser);
  const { refresh } = useSession();
  const router = useRouter();

  return async () => {
    await fetch('/api/auth/logout', { method: 'POST', cache: 'no-store' }).catch(
      () => undefined
    );
    tokenManager.invalidate();
    clearUser();
    await refresh();
    router.replace('/login');
  };
}
