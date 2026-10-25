import { SupplierAuthForm } from "@/features/supplier-authentication/components/supplier-auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <SupplierAuthForm mode="login" nextPath={next} />;
}
