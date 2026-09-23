import { ProfileView } from "@/modules/events/_views/settings/profile-view";
import { PageHeader } from "@eventorch/ui/components/page-header";

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        className="border-b border-border pb-6"
        eyebrow="Account"
        title="Profile"
        description="Your identity and account details."
      />
      <div className="mt-8 max-w-3xl">
        <ProfileView />
      </div>
    </div>
  );
}
