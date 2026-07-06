import { NotificationPreferencesForm } from "@/modules/events/_views/settings/notification-preferences-form";

export default function NotificationPreferencesPage() {
  return (
    <div className="max-w-2xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
      <div className="mb-8">
        <h1 className="text-lg font-semibold text-ink">
          Notification preferences
        </h1>
        <p className="mt-1 text-sm text-ink-4 leading-relaxed">
          Choose which planning events trigger an email so you stay informed
          without noise.
        </p>
      </div>
      <NotificationPreferencesForm />
    </div>
  );
}
