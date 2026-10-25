"use client";

import { useLogout } from "@/features/authentication/hooks/use-logout";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { useState } from "react";
import { toast } from "sonner";

interface LogoutButtonProperties {
  readonly className?: string;
}

export function LogoutButton({ className }: LogoutButtonProperties) {
  const logout = useLogout();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      toast.error("Could not sign out. Check your connection and try again.");
      setIsLoggingOut(false);
    }
  };

  return (
    <ActionButton
      ariaLabel="Log out"
      className={className}
      isDisabled={isLoggingOut}
      onClick={handleLogout}
      size="sm"
      type="button"
      variant="destructiveOutline"
    >
      <Icon name={isLoggingOut ? "Loader2" : "LogoutCurve"} size={16} />
      <span className="hidden sm:inline">
        {isLoggingOut ? "Logging out..." : "Logout"}
      </span>
    </ActionButton>
  );
}
