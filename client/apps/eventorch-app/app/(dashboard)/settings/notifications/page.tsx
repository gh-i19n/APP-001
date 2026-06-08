import { NotificationPreferencesForm } from '@/modules/events/_views/settings/notification-preferences-form';

export default function NotificationPreferencesPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-14">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-ink">Notification preferences</h1>
        <p className="mt-1 text-sm text-ink-4">
          Control which planning notifications you receive by email.
        </p>
      </div>
      <NotificationPreferencesForm />
    </div>
  );
}
