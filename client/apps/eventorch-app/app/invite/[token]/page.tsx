import { AcceptInviteView } from "@/modules/invitations/_views/accept";

interface Props {
  readonly params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  return <AcceptInviteView token={token} />;
}
