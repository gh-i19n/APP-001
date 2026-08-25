import { RolesPermissionsView } from "@/modules/events/_views/settings/roles-permissions-view";
import { PageHeader } from "@eventorch/ui/components/page-header";

export default function RolesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        className="border-b border-border pb-6"
        eyebrow="Organization access"
        title="Roles & Permissions"
        description="Organization roles grant organization-wide capabilities, while event roles grant permissions for an individual event."
      />
      <div className="mt-8">
        <RolesPermissionsView />
      </div>
    </div>
  );
}
