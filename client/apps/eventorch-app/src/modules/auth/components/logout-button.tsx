'use client';

import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useState } from 'react';
import { useLogout } from '../hooks/use-logout';

interface LogoutButtonProperties {
  readonly className?: string;
}

export function LogoutButton({ className }: LogoutButtonProperties) {
  const logout = useLogout();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <Button
      aria-label="Log out"
      className={className}
      disabled={isLoggingOut}
      onClick={handleLogout}
      size="sm"
      type="button"
      variant="destructiveOutline"
    >
      <Icon name={isLoggingOut ? 'Loader2' : 'LogoutCurve'} size={16} />
      <span className="hidden sm:inline">
        {isLoggingOut ? 'Logging out...' : 'Logout'}
      </span>
    </Button>
  );
}
