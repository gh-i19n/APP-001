import { RolesPermissionsView } from "@/modules/events/_views/settings/roles-permissions-view";

export default function RolesPage() {
  return (
    <div className="max-w-3xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
      <div className="mb-8">
        <h1 className="text-lg font-semibold text-ink">Roles &amp; Permissions</h1>
        <p className="mt-1 text-sm text-ink-4 leading-relaxed">
          How access works in Eventorch: organization roles grant org-wide
          capabilities, and event roles grant per-event permissions.
        </p>
      </div>
      <RolesPermissionsView />
    </div>
  );
}
