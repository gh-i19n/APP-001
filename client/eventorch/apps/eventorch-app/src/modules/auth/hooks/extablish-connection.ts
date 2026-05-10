import { AuthenticationResponse } from '@/modules/auth';
import { SetSessionBody } from '@/lib/session';
import { tokenManager } from '@/lib/http/token-manager';

export async function establishSession(
  response: AuthenticationResponse
): Promise<void> {
  const body: SetSessionBody = {
    employee: {
      id: response.user.id,
      fullName: `${response.user.firstName} ${response.user.lastName}`,
      email: response.user.email,
      role: { id: 'admin', name: 'Administrator' },
    },
    tokens: {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    },
    permissions: ['*'],
  };

  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error('Failed to establish session.');
  }

  tokenManager.setToken(
    response.accessToken,
    Date.now() + response.expiresIn * 1000
  );
}
