"use client";

import Link from "next/link";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { useSession } from "@/lib/session";
import { useLogout } from "@/modules/auth";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { MemberRow } from "./member-row";

export function CollaboratorsView() {
  const { data: session } = useSession();
  const logout = useLogout();
  const { data: members = [], isLoading } = useOrganizationMembers();
  const userName = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const currentUserId = session?.user?.employee?.id as string | undefined;

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <header className="sticky top-0 z-50 flex h-16 shrink-0 items-center justify-between border-b border-rule bg-paper/90 px-4 backdrop-blur-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link className="inline-flex items-center gap-2.5" href="/events">
            <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-lg italic">
              e
            </span>
            <span className="font-serif text-xl italic font-medium tracking-tight text-ink">
              Event
              <span className="text-accent not-italic font-normal">orch</span>
            </span>
          </Link>
          <span className="hidden text-lg font-light text-rule sm:inline">
            /
          </span>
          <span className="hidden text-sm font-medium text-ink sm:inline">
            Collaborators
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/events"
            className="hidden h-8 items-center gap-1.5 rounded-md border border-rule bg-paper px-3 text-xs font-medium text-ink-4 transition-[color,border-color] duration-150 hover:border-ink-4 hover:text-ink sm:inline-flex"
          >
            <Icon name="ArrowLeft" size={13} />
            Back to events
          </Link>
          <ThemeSwitcher className="size-8 rounded-md" />
          <UserMenu
            email={userEmail}
            name={userName}
            onLogout={logout}
            links={[
              {
                label: "Settings",
                href: "/settings/notifications",
                icon: "Settings",
              },
              {
                label: "Roles & Permissions",
                href: "/settings/roles",
                icon: "Shield",
              },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-8">
          <h1 className="text-lg font-semibold text-ink">Collaborators</h1>
          <p className="mt-1 text-sm text-ink-4 leading-relaxed">
            Manage workspace members and their access level.
          </p>
        </div>

        <div className="bg-eo-card border border-rule rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="py-10 text-center text-ink-4 text-sm">
              Loading members…
            </div>
          ) : members.length === 0 ? (
            <div className="py-10 text-center">
              <div className="text-ink-4 text-sm">No members found.</div>
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {members.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
