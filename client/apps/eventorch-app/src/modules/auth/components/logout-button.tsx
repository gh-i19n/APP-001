'use client';

import { MainButton } from '@eventorch/ui/lib/button/index';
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
    <MainButton
      ariaLabel="Log out"
      className={className}
      isDisabled={isLoggingOut}
      onClick={handleLogout}
      size="sm"
      type="button"
      variant="destructiveOutline"
    >
      <Icon name={isLoggingOut ? 'Loader2' : 'LogoutCurve'} size={16} />
      <span className="hidden sm:inline">
        {isLoggingOut ? 'Logging out...' : 'Logout'}
      </span>
    </MainButton>
  );
}
