import { NotificationPreferencesForm } from "@/features/settings/components/notification-preferences-form";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { PageHeader } from "@eventorch/ui/components/page-header";

export default function NotificationPreferencesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        className="border-b border-border pb-6"
        eyebrow="Account"
        title="Email preferences"
        description="Choose which planning events trigger email. In-app alerts remain in your notification bell."
        actions={
          <ActionButton
            type="button"
            href="/notifications"
            size="sm"
            variant="outline"
          >
            Open notification inbox
          </ActionButton>
        }
      />
      <div className="mt-8 max-w-3xl">
        <NotificationPreferencesForm />
      </div>
    </div>
  );
}
