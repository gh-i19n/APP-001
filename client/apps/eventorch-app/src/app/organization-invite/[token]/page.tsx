import { AcceptOrganizationInvitationView } from "@/features/invitations/components/organization-accept/index";

interface Props {
  readonly params: Promise<{ token: string }>;
}

export default async function OrganizationInvitePage({ params }: Props) {
  const { token } = await params;
  return <AcceptOrganizationInvitationView token={token} />;
}
