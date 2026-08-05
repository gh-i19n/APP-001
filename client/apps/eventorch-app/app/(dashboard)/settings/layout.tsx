"use client";


import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLogout } from "@/modules/auth/hooks/use-logout";
import { useSession } from "@/lib/session";
import { BreadcrumbTrail } from "@eventorch/ui/components/breadcrumbs";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { ReactNode } from "react";

const NAV = [
  {
    group: "Workspace",
    items: [
      {
        label: "Collaborators",
        href: "/settings/collaborators",
        icon: "Users" as const,
      },
    ],
  },
  {
    group: "Account",
    items: [
      {
        label: "Profile",
        href: "/settings/profile",
        icon: "Profile" as const,
      },
      {
        label: "Notifications",
        href: "/settings/notifications",
        icon: "Notification" as const,
      },
    ],
  },
  {
    group: "Organization",
    items: [
      {
        label: "Roles & Permissions",
        href: "/settings/roles",
        icon: "Shield" as const,
      },
    ],
  },
] as const;

export default function SettingsLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  const pathname = usePathname();
  const logout = useLogout();
  const { data: session } = useSession();
  const userName = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const allSettingsNavItems: { label: string; href: string }[] = NAV.reduce(
    (items: { label: string; href: string }[], section) =>
      items.concat(section.items),
    [],
  );
  const activeItem = allSettingsNavItems.find(
    (item) => pathname === item.href,
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="sticky top-0 z-50 flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link className="inline-flex items-center gap-2.5" href="/events">
            <span className="grid place-items-center w-7 h-7 rounded-md bg-foreground text-surface font-serif text-base italic">
              e
            </span>
            <span className="font-serif text-lg italic font-medium tracking-tight text-foreground">
              Event
              <span className="text-primary not-italic font-normal">orch</span>
            </span>
          </Link>
          <span className="hidden text-lg font-light text-border sm:inline">
            /
          </span>
          <BreadcrumbTrail
            className="hidden sm:block"
            items={[
              { label: "Settings", href: activeItem ? "/settings" : null },
              ...(activeItem ? [{ label: activeItem.label }] : []),
            ]}
          />
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/events"
            className="hidden h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground-muted transition-[color,border-color] duration-160 hover:border-foreground-muted hover:text-foreground sm:inline-flex"
          >
            <Icon name="ArrowLeft2" size={13} />
            Back to events
          </Link>
          <UserMenu
            email={userEmail}
            name={userName}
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

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav className="flex shrink-0 gap-2 overflow-x-auto border-b border-border bg-surface px-4 py-3 md:block md:h-full md:w-56 md:overflow-y-auto md:border-b-0 md:border-r md:px-3 md:py-6">
          {NAV.map((section) => (
            <div key={section.group} className="shrink-0 md:mb-6">
              <div className="mb-1.5 hidden px-3 text-xs font-semibold text-foreground-muted md:block">
                {section.group}
              </div>
              {section.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn("flex h-9 items-center gap-2.5 whitespace-nowrap rounded-md px-3 text-sm transition-colors duration-120 md:h-8", active
                        ? "bg-surface text-foreground font-medium"
                        : "text-foreground-muted hover:text-foreground hover:bg-surface/60")}
                  >
                    <Icon name={item.icon} size={14} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
