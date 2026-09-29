import { AcceptOrganizationInvitationView } from "@/modules/invitations/_views/organization-accept";

interface Props {
  readonly params: Promise<{ token: string }>;
}

export default async function OrganizationInvitePage({ params }: Props) {
  const { token } = await params;
  return <AcceptOrganizationInvitationView token={token} />;
}
