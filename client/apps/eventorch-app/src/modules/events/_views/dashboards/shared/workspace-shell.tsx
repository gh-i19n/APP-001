"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import { useLogout } from "@/modules/auth";
import type {
  PlanningServiceNode,
  PlanningWorkstreamNode,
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
  readonly workstream: PlanningWorkstreamNode | null;
  readonly children: ReactNode;
}

export function WorkspaceShell({
  service,
  eventId,
  eventName,
  workstream,
  children,
}: WorkspaceShellProps) {
  const { data: session } = useSession();
  const logout = useLogout();

  const owner = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const servicesHref = `/events/${eventId}/planning/services`;

  return (
    <>
      <header className="sticky top-0 z-50 grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-rule bg-paper/90 px-4 backdrop-blur-sm sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            className="inline-flex items-center gap-2.5 flex-shrink-0"
            href="/events"
          >
            <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
              e
            </span>
          </Link>

          <nav
            aria-label="breadcrumb"
            className="flex items-center gap-1 text-sm min-w-0"
          >
            <Link
              href={`/events/${eventId}/planning`}
              className="text-ink-4 hover:text-ink transition-colors truncate max-w-[120px]"
            >
              {eventName}
            </Link>
            <Icon
              name="ChevronRight"
              size={13}
              className="text-ink-6 flex-shrink-0"
            />
            <Link
              href={servicesHref}
              className="text-ink-4 hover:text-ink transition-colors flex-shrink-0"
            >
              Services
            </Link>
            <Icon
              name="ChevronRight"
              size={13}
              className="text-ink-6 flex-shrink-0"
            />
            <span className="text-ink font-medium truncate max-w-[220px]">
              {service.label}
            </span>
          </nav>
        </div>

        <div className="hidden lg:block" />

        <div className="flex items-center gap-2.5">
          <span className="hidden items-center gap-1.5 h-6 px-2.5 rounded-full text-xs font-medium bg-accent-tint border border-transparent text-accent-ink flex-shrink-0 sm:inline-flex">
            <Icon name="Briefcase" size={11} />
            Planner workspace
          </span>
          <ThemeSwitcher className="size-8 rounded-[5px]" />
          <UserMenu
            email={userEmail}
            name={owner}
            onLogout={logout}
            links={[
              { label: "Collaborators", href: "/collaborators", icon: "Users" },
              {
                label: "Roles & Permissions",
                href: "/settings/roles",
                icon: "Shield",
              },
              {
                label: "Notification preferences",
                href: "/settings/notifications",
                icon: "Notification",
              },
            ]}
          />
        </div>
      </header>

      <div className="sticky top-16 z-49 flex h-10 items-center gap-3 overflow-x-auto whitespace-nowrap border-b border-rule bg-paper px-4 text-xs sm:px-6">
        <span className="text-ink-4 uppercase tracking-[0.08em] font-medium">
          {categoryLabel(service.category)}
        </span>
        {workstream && (
          <>
            <span className="text-ink-6">·</span>
            <span className="text-ink-4">{workstream.name}</span>
          </>
        )}
        <span className="text-ink-6">·</span>
        <span className="text-ink-4">{statusLabel(service.status)}</span>
        {service.progressPercent !== null && (
          <>
            <span className="text-ink-6">·</span>
            <span className="text-ink-4">{service.progressPercent}% ready</span>
          </>
        )}
        <Link
          href={servicesHref}
          className="ml-auto flex items-center gap-1 text-ink-4 hover:text-ink transition-colors flex-shrink-0"
        >
          <Icon name="ArrowLeft" size={12} />
          Back to services
        </Link>
      </div>

      <main className="min-h-[calc(100vh-6.625rem)] bg-paper">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </div>
      </main>
    </>
  );
}
