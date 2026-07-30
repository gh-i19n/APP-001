import { ProfileView } from "@/modules/events/_views/settings/profile-view";

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-8 border-b border-rule pb-6">
        <div className="mb-2 text-xs font-medium uppercase tracking-widest text-ink-4">Account</div>
        <h1 className="m-0 text-3xl font-normal tracking-tight text-ink">Profile</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
          Your identity and account details.
        </p>
      </div>
      <div className="max-w-3xl">
        <ProfileView />
      </div>
    </div>
  );
}
