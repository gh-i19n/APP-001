import { AcceptInviteView } from "@/features/invitations/components/accept/index";

interface Props {
  readonly params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  return <AcceptInviteView token={token} />;
}
