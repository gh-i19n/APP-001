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
    <div className="p-6 sm:p-8">
      <h1 className="mb-1 font-serif text-2xl font-medium text-ink">
        Settings
      </h1>
      <p className="mb-8 max-w-lg text-sm text-ink-4">
        Manage your account, organization, and notification preferences.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-start gap-4 rounded-xl border border-rule bg-eo-card p-5 transition-shadow hover:shadow-sm"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-tint text-accent">
              <Icon name={item.icon} size={18} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink">{item.label}</div>
              <div className="mt-1 text-xs text-ink-4">{item.description}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
