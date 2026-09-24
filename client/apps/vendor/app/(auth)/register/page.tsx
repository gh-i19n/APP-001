import { SupplierAuthForm } from "../../../src/components/supplier-auth-form";

export default async function RegisterPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <SupplierAuthForm mode="register" nextPath={next} />;
}
