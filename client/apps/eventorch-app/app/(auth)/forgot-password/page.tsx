import type { Metadata } from "next";
import { ForgotPassword } from "@/modules/auth/_views/forgot-password";

export const metadata: Metadata = {
  title: "Forgot password",
};

/** Route for `/forgot-password`: step 1 of password recovery. */
export default function ForgotPasswordPage() {
  return <ForgotPassword />;
}
