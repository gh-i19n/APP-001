"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Field } from "@eventorch/ui/components/field";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { FormField } from "@eventorch/ui/lib/inputs";
import { AuthPageIntro } from "../../components/auth-page-intro";
import { AuthShell } from "../../components/auth-shell";
import { ResetPasswordFormSchema } from "../../form-schemas";
import { resetPasswordSchema, type ResetPasswordFormData } from "../../schemas";
import { getAuthErrorMessage } from "../../services/auth-errors";
import { useConfirmPasswordResetMutation } from "../../services/use-auth-service";

interface ResetPasswordProperties {
  /** Token from the emailed link's `?token=` query, or null when it's missing. */
  token: string | null;
}

/**
 * Where the reset page currently is. One explicit state rather than several
 * booleans, so the page can only ever be in one valid state.
 */
type Step = "form" | "done";

/**
 * Step 2 of password recovery (`/reset-password?token=…`). The user picks a
 * new password; the backend checks the token and, on success, signs them out
 * of every other session.
 *
 * A missing token, or one the backend rejects (expired, used, superseded), is
 * a dead end, so both cases point the user back to `/forgot-password` for a
 * fresh link.
 */
export function ResetPassword({ token }: ResetPasswordProperties) {
  const confirmReset = useConfirmPasswordResetMutation();
  const [step, setStep] = useState<Step>("form");

  // The token now lives in this component's props, so strip it from the
  // address bar and browser history — anyone who later sees the URL (shared
  // screen, history, an extension) can't reuse the link. A reload then shows
  // the "incomplete link" notice, which points to requesting a fresh one.
  useEffect(() => {
    if (token) window.history.replaceState(null, "", "/reset-password");
  }, [token]);
  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  /** Sends the new password with the token and moves to the done step, or shows why it failed. */
  const submit = form.handleSubmit(({ newPassword }) => {
    if (!token) return;
    confirmReset.mutate(
      { token, newPassword },
      {
        onSuccess: () => setStep("done"),
        onError: (error) => {
          form.setError("root", {
            message: getAuthErrorMessage(error, "resetPassword"),
          });
        },
      },
    );
  });
  const rootError = form.formState.errors.root?.message;

  /** Recovery action shared by the "missing link" and "rejected link" notices. */
  const requestNewLink = (
    <MainButton
      href="/forgot-password"
      variant="link"
      size="link"
      className="mt-2 text-xs"
    >
      Request a new link
    </MainButton>
  );

  return (
    <AuthShell>
      <div className="space-y-6">
        <AuthPageIntro
          icon="Shield"
          eyebrow="Account recovery"
          description="Choose a new password for your Eventorch account."
        />

        {!token ? (
          <InlineNotice
            tone="risk"
            icon={<Icon name="Danger" size={16} />}
            title="This reset link is incomplete"
          >
            <p className="m-0">
              Open the link from your email again, or request a new one.
            </p>
            {requestNewLink}
          </InlineNotice>
        ) : step === "done" ? (
          <EmptyState
            icon={<Icon name="TickCircle" size={20} />}
            title="Password updated"
            titleAs="h2"
            description="Your password has been changed. Any other signed-in sessions will end within the hour. Sign in with your new password."
            actions={
              <MainButton href="/login" variant="primary" className="w-full">
                Sign in
              </MainButton>
            }
          />
        ) : (
          <Card className="rounded-lg border border-border bg-surface">
            <CardContent className="p-6">
              <FormProvider {...form}>
                <form onSubmit={submit} className="space-y-5" noValidate>
                  {rootError ? (
                    <InlineNotice
                      tone="risk"
                      icon={<Icon name="Danger" size={16} />}
                      title="We couldn't update your password"
                    >
                      <p className="m-0">{rootError}</p>
                      {requestNewLink}
                    </InlineNotice>
                  ) : null}

                  <Field className="space-y-4">
                    {Object.entries(ResetPasswordFormSchema.properties)
                      .sort(([, a], [, b]) => a["x-order"] - b["x-order"])
                      .map(([name, field]) => (
                        <FormField
                          key={name}
                          name={name}
                          label={field["x-label"]}
                          type="password"
                          placeholder={field["x-description"]}
                        />
                      ))}
                    <MainButton
                      size="lg"
                      variant="primary"
                      type="submit"
                      isLoading={confirmReset.isPending}
                      isDisabled={confirmReset.isPending}
                      className="mt-1 h-11 w-full text-sm"
                    >
                      {confirmReset.isPending
                        ? "Updating password..."
                        : "Update password"}
                    </MainButton>
                  </Field>
                </form>
              </FormProvider>
            </CardContent>
          </Card>
        )}

        {step === "done" ? null : (
          <div className="text-center">
            <MainButton
              href="/login"
              variant="link"
              size="link"
              icon={<Icon name="ArrowLeft2" />}
              isLeftIconVisible
              className="text-xs"
            >
              Back to sign in
            </MainButton>
          </div>
        )}
      </div>
    </AuthShell>
  );
}
