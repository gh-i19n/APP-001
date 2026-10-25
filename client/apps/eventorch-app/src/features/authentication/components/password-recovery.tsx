"use client";

import { AuthShell } from "@/features/authentication/components/auth-shell";
import {
  useRequestPasswordResetMutation,
  useResetPasswordMutation,
} from "@/features/authentication/services/use-auth-service";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormField } from "@eventorch/ui/components/inputs/index";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/primitives/alert";
import { Card, CardContent } from "@eventorch/ui/primitives/card";
import { FieldGroup } from "@eventorch/ui/primitives/field";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { z } from "zod";

const requestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});
const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(72, "Use no more than 72 characters."),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type RequestForm = z.infer<typeof requestSchema>;
type ResetForm = z.infer<typeof resetSchema>;

function messageOf(error: unknown, fallback: string): string {
  if (isAxiosError(error) && !error.response)
    return "We could not reach Eventorch. Check your connection and try again.";
  return error instanceof Error && error.message ? error.message : fallback;
}

export function ForgotPassword() {
  const request = useRequestPasswordResetMutation();
  const [sent, setSent] = useState(false);
  const form = useForm<RequestForm>({
    resolver: zodResolver(requestSchema),
    defaultValues: { email: "" },
  });
  const submit = form.handleSubmit(async ({ email }) => {
    form.clearErrors("root");
    try {
      await request.mutateAsync(email);
      setSent(true);
    } catch (error) {
      form.setError("root", {
        message: messageOf(
          error,
          "Password recovery is unavailable. Try again later.",
        ),
      });
    }
  });
  const pending = request.isPending || form.formState.isSubmitting;

  /** Keyboard flow: move focus to the first invalid control after a failed submit. */
  useEffect(() => {
    if (!form.formState.isSubmitted || form.formState.isSubmitting) return;
    const names = Object.keys(form.formState.errors).filter(
      (key) => key !== "root",
    );
    if (names.length === 0) return;
    document.getElementById(names[0])?.focus();
  }, [
    form.formState.errors,
    form.formState.isSubmitted,
    form.formState.isSubmitting,
  ]);

  return (
    <AuthShell
      title="Reset your password"
      description="Enter your Eventorch account email. We'll send a link if the account exists."
      footer={
        <Link
          className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          href="/login"
        >
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <Alert role="status" variant="info">
          <Icon name="MailOpen" size={18} />
          <AlertTitle>Check your email</AlertTitle>
          <AlertDescription>
            If an account exists for that address, a reset link is on its way.
            It expires in 30 minutes. Check your spam folder if it does not
            arrive.
          </AlertDescription>
        </Alert>
      ) : (
        <Card className="gap-0 p-0">
          <CardContent className="p-5 sm:p-6">
            <FormProvider {...form}>
              <form onSubmit={submit} noValidate>
                <FieldGroup className="gap-5">
                  {form.formState.errors.root?.message ? (
                    <Alert variant="destructive" role="alert">
                      <Icon name="AlertTriangle" size={16} />
                      <AlertTitle>Could not send a reset link</AlertTitle>
                      <AlertDescription>
                        {form.formState.errors.root.message}
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  <FormField
                    name="email"
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    placeholder="name@organization.com"
                    disabled={pending}
                    autoFocus
                  />
                  <ActionButton
                    className="h-11 w-full"
                    type="submit"
                    isDisabled={pending}
                    ariaLabel={
                      pending ? "Sending reset link" : "Send reset link"
                    }
                  >
                    {pending ? (
                      <Icon name="Loader2" size={17} className="animate-spin" />
                    ) : (
                      <Icon name="ArrowRight" size={17} />
                    )}
                    {pending ? "Sending link…" : "Send reset link"}
                  </ActionButton>
                </FieldGroup>
              </form>
            </FormProvider>
          </CardContent>
        </Card>
      )}
    </AuthShell>
  );
}

export function ResetPassword({ token }: { token?: string }) {
  const reset = useResetPasswordMutation();
  const [complete, setComplete] = useState(false);
  const form = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const submit = form.handleSubmit(async ({ password }) => {
    form.clearErrors("root");
    if (!token) return;
    try {
      await reset.mutateAsync({ token, password });
      form.reset();
      setComplete(true);
    } catch (error) {
      form.setError("root", {
        message: messageOf(
          error,
          "Could not reset your password. Request a new link.",
        ),
      });
    }
  });
  const pending = reset.isPending || form.formState.isSubmitting;

  /** Keyboard flow: move focus to the first invalid control after a failed submit. */
  useEffect(() => {
    if (!form.formState.isSubmitted || form.formState.isSubmitting) return;
    const names = Object.keys(form.formState.errors).filter(
      (key) => key !== "root",
    );
    if (names.length === 0) return;
    document.getElementById(names[0])?.focus();
  }, [
    form.formState.errors,
    form.formState.isSubmitted,
    form.formState.isSubmitting,
  ]);

  return (
    <AuthShell
      title={complete ? "Password updated" : "Choose a new password"}
      description={
        complete
          ? "Existing sessions have ended. Sign in with your new password."
          : "Choose a new password for your Eventorch account."
      }
      footer={
        <Link
          className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          href="/login"
        >
          Back to sign in
        </Link>
      }
    >
      {!token ? (
        <Alert variant="destructive" role="alert">
          <Icon name="AlertTriangle" size={16} />
          <AlertTitle>Reset link missing</AlertTitle>
          <AlertDescription>
            Request a new password reset link from the sign in page.{" "}
            <Link className="underline" href="/forgot-password">
              Request a link
            </Link>
          </AlertDescription>
        </Alert>
      ) : complete ? (
        <ActionButton
          type="button"
          className="h-11 w-full"
          href="/login"
          ariaLabel="Sign in"
        >
          <Icon name="ArrowRight" size={17} />
          Sign in
        </ActionButton>
      ) : (
        <Card className="gap-0 p-0">
          <CardContent className="p-5 sm:p-6">
            <FormProvider {...form}>
              <form onSubmit={submit} noValidate>
                <FieldGroup className="gap-5">
                  {form.formState.errors.root?.message ? (
                    <Alert variant="destructive" role="alert">
                      <Icon name="AlertTriangle" size={16} />
                      <AlertTitle>Could not reset password</AlertTitle>
                      <AlertDescription>
                        {form.formState.errors.root.message}{" "}
                        <Link className="underline" href="/forgot-password">
                          Request another link
                        </Link>
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  <FormField
                    name="password"
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    description="Use 8 to 72 characters and a password you do not use elsewhere."
                    descriptionClassName="text-[10px]"
                    disabled={pending}
                    autoFocus
                  />
                  <FormField
                    name="confirmPassword"
                    label="Confirm new password"
                    type="password"
                    autoComplete="new-password"
                    disabled={pending}
                  />
                  <ActionButton
                    className="h-11 w-full"
                    type="submit"
                    isDisabled={pending}
                    ariaLabel={
                      pending ? "Updating password" : "Update password"
                    }
                  >
                    {pending ? (
                      <Icon name="Loader2" size={17} className="animate-spin" />
                    ) : (
                      <Icon name="ArrowRight" size={17} />
                    )}
                    {pending ? "Updating password…" : "Update password"}
                  </ActionButton>
                </FieldGroup>
              </form>
            </FormProvider>
          </CardContent>
        </Card>
      )}
    </AuthShell>
  );
}
