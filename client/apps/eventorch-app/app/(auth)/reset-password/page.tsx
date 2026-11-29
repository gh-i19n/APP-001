import type { Metadata } from "next";
import { ResetPassword } from "@/modules/auth/_views/reset-password";

export const metadata: Metadata = {
  title: "Reset password",
  // The secret reset token is in this page's URL; never send it to other
  // sites in the Referer header when the user follows a link or loads assets.
  referrer: "no-referrer",
};

/**
 * Route for `/reset-password?token=…`: step 2 of password recovery. Reads the
 * token on the server (Next 16 passes `searchParams` as a Promise) and hands
 * it to the client view, which avoids a client-side Suspense boundary.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const value = Array.isArray(token) ? token[0] : token;
  return <ResetPassword token={value?.trim() ? value.trim() : null} />;
}
