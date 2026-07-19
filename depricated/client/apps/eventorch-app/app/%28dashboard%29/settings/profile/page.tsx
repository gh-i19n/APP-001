import { ProfileView } from "@/modules/events/_views/settings/profile-view";

export default function ProfilePage() {
  return (
    <div className="max-w-2xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
      <div className="mb-8">
        <h1 className="text-lg font-semibold text-ink">Profile</h1>
        <p className="mt-1 text-sm text-ink-4 leading-relaxed">
          Your identity and account details.
        </p>
      </div>
      <ProfileView />
    </div>
  );
}
