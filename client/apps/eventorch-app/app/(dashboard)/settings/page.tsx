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
      <div className="mb-8 border-b border-rule pb-6">
        <div className="mb-2 text-xs font-medium uppercase tracking-widest text-ink-4">
          Workspace settings
        </div>
        <h1 className="mb-1 font-serif text-3xl font-normal tracking-tight text-ink">
        Settings
        </h1>
        <p className="m-0 max-w-2xl text-sm text-ink-4">
          Manage your account, organization access, and notification preferences.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-start gap-4 rounded-lg border border-rule bg-eo-card p-5 transition-colors hover:border-accent/50 hover:bg-paper-2"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-tint text-accent">
              <Icon name={item.icon} size={18} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink transition-colors group-hover:text-accent-ink">{item.label}</div>
              <div className="mt-1 text-xs text-ink-4">{item.description}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
