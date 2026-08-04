import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";

const LINKS = [
  {
    label: "Profile",
    href: "/settings/profile",
    description: "View and edit your name and account details.",
    icon: "Profile" as const,
  },
  {
    label: "Collaborators",
    href: "/settings/collaborators",
    description: "Manage your team members and their workspace access.",
    icon: "Users" as const,
  },
  {
    label: "Notifications",
    href: "/settings/notifications",
    description: "Manage your notification preferences and alert channels.",
    icon: "Notification" as const,
  },
  {
    label: "Roles & Permissions",
    href: "/settings/roles",
    description: "Control access levels and permissions for your organization.",
    icon: "Shield" as const,
  },
];

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-8 border-b border-border pb-6">
        <div className="mb-2 text-xs font-medium text-foreground-muted">
          Workspace settings
        </div>
        <h1 className="mb-1 font-serif text-3xl font-normal tracking-tight text-foreground">
        Settings
        </h1>
        <p className="m-0 max-w-2xl text-sm text-foreground-muted">
          Manage your account, organization access, and notification preferences.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-start gap-4 rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/50 hover:bg-surface-subtle"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary">
              <Icon name={item.icon} size={18} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground transition-colors group-hover:text-primary">{item.label}</div>
              <div className="mt-1 text-xs text-foreground-muted">{item.description}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
