import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { PageHeader } from "@eventorch/ui/components/page-header";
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
    description: "Understand organization and event roles, scopes, and permissions.",
    icon: "Shield" as const,
  },
];

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        className="border-b border-border/50 pb-6"
        title="Settings"
        description="Manage your account, organization access, and notification preferences."
      />
      <nav
        aria-label="Settings sections"
        className="mt-8 grid gap-4 md:grid-cols-2"
      >
        {LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:bg-surface-subtle">
              <CardHeader>
                <CardTitle className="transition-colors group-hover:text-primary">
                  {item.label}
                </CardTitle>
                <CardDescription>{item.description}</CardDescription>
                <CardAction>
                  <span className="grid size-10 place-items-center rounded-lg bg-primary-subtle text-primary">
                    <Icon name={item.icon} size={18} />
                  </span>
                </CardAction>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </nav>
    </div>
  );
}
