export default function RolesPage() {
  return (
    <div className="max-w-2xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
      <div className="mb-8">
        <h1 className="text-lg font-semibold text-ink">
          Roles &amp; Permissions
        </h1>
        <p className="mt-1 text-sm text-ink-4 leading-relaxed">
          Organization-level roles and access control. Full RBAC management
          coming soon.
        </p>
      </div>
      <div className="rounded-lg border border-rule bg-eo-card p-4 sm:p-6">
        <div className="text-sm text-ink-4">
          Role configuration will be available in the next release.
        </div>
      </div>
    </div>
  );
}
