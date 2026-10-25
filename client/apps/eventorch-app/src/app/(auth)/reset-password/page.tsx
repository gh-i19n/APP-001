import { ResetPassword } from "@/features/authentication/components/password-recovery";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ResetPassword token={token} />;
}
