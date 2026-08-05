import { NotificationPreferencesForm } from "@/modules/events/_views/settings/notification-preferences-form";

export default function NotificationPreferencesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-8 border-b border-border pb-6">
        <div className="mb-2 text-xs font-medium text-foreground-muted">Account</div>
        <h1 className="m-0 text-3xl font-normal tracking-tight text-foreground">
          Notification preferences
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted">
          Choose which planning events trigger an email so you stay informed
          without noise.
        </p>
      </div>
      <div className="max-w-3xl">
        <NotificationPreferencesForm />
      </div>
    </div>
  );
}
