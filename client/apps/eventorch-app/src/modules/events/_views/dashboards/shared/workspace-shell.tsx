"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import { OrgSwitcher } from "@/modules/auth/components/org-switcher";
import { useLogout } from "@/modules/auth";
import type {
  PlanningServiceNode,
  PlanningCapabilityNode,
} from "../../../types/corporate-planning";

function categoryLabel(raw: string): string {
  return raw.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function statusLabel(raw: string): string {
  return raw.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

interface WorkspaceShellProps {
  readonly service: PlanningServiceNode;
  readonly eventId: string;
  readonly eventName: string;
  readonly capability: PlanningCapabilityNode | null;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

export function WorkspaceShell({
  service,
  eventId,
  eventName,
  capability,
  actions,
  children,
}: WorkspaceShellProps) {
  const { data: session } = useSession();
  const logout = useLogout();

  const owner = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const servicesHref = `/events/${eventId}/coordination/services`;

  return (
    <>
      <header className="sticky top-0 z-50 grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-sm sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            className="inline-flex items-center gap-2.5 shrink-0"
            href="/events"
          >
            <span className="grid place-items-center w-7 h-7 rounded-md bg-foreground text-surface font-serif text-base italic">
              e
            </span>
          </Link>

          <BreadcrumbTrail
            className="min-w-0"
            onBack
            items={[
              { label: eventName, href: `/events/${eventId}/overview` },
              { label: "Services", href: servicesHref },
              { label: service.label },
            ]}
          />
        </div>

        <div className="hidden lg:block" />

        <div className="flex items-center gap-2.5">
          <span className="hidden items-center gap-1.5 h-6 px-2.5 rounded-full text-xs font-medium bg-primary-subtle border border-transparent text-primary shrink-0 sm:inline-flex">
            <Icon name="Briefcase" size={11} />
            Planner workspace
          </span>
          <OrgSwitcher />
          <UserMenu
            email={userEmail}
            name={owner}
            onLogout={logout}
            showThemeToggle
            links={[
              {
                label: "View profile",
                href: "/settings/profile",
                icon: "Profile",
              },
              { label: "Settings", href: "/settings", icon: "Settings" },
            ]}
          />
        </div>
      </header>

      <div className="sticky top-16 z-40 flex h-10 items-center gap-3 overflow-x-auto whitespace-nowrap border-b border-border bg-surface px-4 text-xs sm:px-6">
        <span className="text-foreground-muted font-medium">
          {categoryLabel(service.category)}
        </span>
        {capability && (
          <>
            <span className="text-foreground-muted">·</span>
            <span className="text-foreground-muted">{capability.name}</span>
          </>
        )}
        <span className="text-foreground-muted">·</span>
        <span className="text-foreground-muted">{statusLabel(service.status)}</span>
        {service.progressPercent !== null && (
          <>
            <span className="text-foreground-muted">·</span>
            <span className="text-foreground-muted">{service.progressPercent}% ready</span>
          </>
        )}
        <span className="ml-auto flex items-center gap-3">{actions}</span>
      </div>

      <main className="min-h-screen bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </div>
      </main>
    </>
  );
}
