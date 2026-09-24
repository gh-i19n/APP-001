import { ResetPassword } from "@/modules/auth/_views/password-recovery";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ResetPassword token={token} />;
}
