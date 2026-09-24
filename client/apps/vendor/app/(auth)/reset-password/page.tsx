import { SupplierPasswordRecovery } from "../../../src/components/supplier-password-recovery";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <SupplierPasswordRecovery token={token ?? ""} />;
}
