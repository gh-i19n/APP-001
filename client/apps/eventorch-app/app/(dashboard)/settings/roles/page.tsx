import { RolesPermissionsView } from "@/modules/events/_views/settings/roles-permissions-view";

export default function RolesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-8 border-b border-border pb-6">
        <div className="mb-2 text-xs font-medium text-foreground-muted">
          Organization access
        </div>
        <h1 className="m-0 text-3xl font-normal tracking-tight text-foreground">
          Roles &amp; Permissions
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted">
          How access works in Eventorch: organization roles grant org-wide
          capabilities, and event roles grant per-event permissions.
        </p>
      </div>
      <RolesPermissionsView />
    </div>
  );
}
