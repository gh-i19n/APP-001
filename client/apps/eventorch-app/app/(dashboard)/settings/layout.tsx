"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLogout } from "@/modules/auth/hooks/use-logout";
import { useSession } from "@/lib/session";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { ReactNode } from "react";

const NAV = [
  {
    group: "Account",
    items: [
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

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 flex items-center justify-between h-16 px-6 border-b border-rule bg-paper/90 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-4">
          <Link className="inline-flex items-center gap-2.5" href="/events">
            <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
              e
            </span>
            <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
              Event
              <span className="text-accent not-italic font-normal">orch</span>
            </span>
          </Link>
          <span className="text-rule text-lg font-light">/</span>
          <span className="text-sm font-medium text-ink">Settings</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[5px] text-xs font-medium text-ink-4 border border-rule bg-paper hover:text-ink hover:border-ink-4 transition-[color,border-color] duration-160"
          >
            <Icon name="ArrowLeft2" size={13} />
            Back to events
          </Link>
          <UserMenu
            email={userEmail}
            name={userName}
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

      <div className="flex flex-1 min-h-0">
        <nav className="w-56 shrink-0 border-r border-rule bg-paper px-3 py-6">
          {NAV.map((section) => (
            <div key={section.group} className="mb-6">
              <div className="px-3 mb-1.5 text-xs font-semibold tracking-widest uppercase text-ink-5">
                {section.group}
              </div>
              {section.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 h-8 px-3 rounded-md text-sm transition-colors duration-120 ${
                      active
                        ? "bg-eo-card text-ink font-medium"
                        : "text-ink-4 hover:text-ink hover:bg-eo-card/60"
                    }`}
                  >
                    <Icon name={item.icon} size={14} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <main className="flex-1 min-w-0 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
