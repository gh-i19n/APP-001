"use client";

import { OrgSwitcher } from "@/features/authentication/components/org-switcher";
import { useLogout } from "@/features/authentication/index";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { useSession } from "@/infrastructure/session/index";
import { UserMenu } from "@eventorch/ui/components/user-menu/index";
import Link from "next/link";
import type { ReactNode } from "react";

interface EventCatalogShellProperties {
  readonly children: ReactNode;
  readonly contentClassName: string;
  readonly notificationEventId?: string;
}

/** Shared application header and page frame for the event catalog journeys. */
export function EventCatalogShell({
  children,
  contentClassName,
  notificationEventId,
}: EventCatalogShellProperties) {
  const { data: session } = useSession();
  const logout = useLogout();
  const userName = session?.user?.employee?.fullName ?? "Planner";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-sm sm:px-6">
        <Link className="inline-flex items-center gap-2.5" href="/events">
          <span className="grid size-7 place-items-center rounded-md bg-foreground font-serif text-lg italic text-background">
            e
          </span>
          <span className="font-serif text-xl font-medium italic tracking-tight text-foreground">
            Event
            <span className="font-normal not-italic text-primary">orch</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <OrgSwitcher />
          <NotificationBell eventId={notificationEventId} />
          <UserMenu
            email={session?.user?.employee?.email}
            name={userName}
            onLogout={logout}
            showThemeToggle
            links={[
              {
                label: "View profile",
                href: "/settings/profile",
                icon: "Profile",
              },
              { label: "Setting2", href: "/settings", icon: "Setting2" },
            ]}
          />
        </div>
      </header>
      <main className={contentClassName}>{children}</main>
    </div>
  );
}
