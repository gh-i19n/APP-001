import { NotificationPreferencesForm } from "@/modules/events/_views/settings/notification-preferences-form";
import { PageHeader } from "@eventorch/ui/components/page-header";

export default function NotificationPreferencesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        className="border-b border-border pb-6"
        eyebrow="Account"
        title="Notification preferences"
        description="Choose which planning events trigger an email so you stay informed without noise."
      />
      <div className="mt-8 max-w-3xl">
        <NotificationPreferencesForm />
      </div>
    </div>
  );
}
