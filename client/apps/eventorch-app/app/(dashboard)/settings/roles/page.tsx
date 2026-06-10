export default function RolesPage() {
  return (
    <div className="max-w-2xl px-10 py-10">
      <div className="mb-8">
        <h1 className="text-lg font-semibold text-ink">
          Roles &amp; Permissions
        </h1>
        <p className="mt-1 text-sm text-ink-4 leading-relaxed">
          Organization-level roles and access control. Full RBAC management
          coming soon.
        </p>
      </div>
      <div className="bg-eo-card border border-rule rounded-lg p-6">
        <div className="text-sm text-ink-4">
          Role configuration will be available in the next release.
        </div>
      </div>
    </div>
  );
}
