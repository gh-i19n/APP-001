"use client";

import { useState } from "react";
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
import { ForgotPasswordFormSchema } from "../../form-schemas";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormData,
} from "../../schemas";
import { getAuthErrorMessage } from "../../services/auth-errors";
import { useRequestPasswordResetMutation } from "../../services/use-auth-service";

/**
 * Step 1 of password recovery (`/forgot-password`). The user enters their
 * email and we ask the backend to send a reset link.
 *
 * Once the request is accepted the form is replaced by a "check your email"
 * state. That message is deliberately the same whether or not the email has
 * an account — the backend never tells us, so the page can't leak it either.
 */
export function ForgotPassword() {
  const requestReset = useRequestPasswordResetMutation();
  // The email the link was requested for; non-null switches to the sent state.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  /** Validates, sends the request, and either shows the sent state or a form-level error. */
  const submit = form.handleSubmit((payload) => {
    requestReset.mutate(payload, {
      onSuccess: () => setSentTo(payload.email),
      onError: (error) => {
        form.setError("root", {
          message: getAuthErrorMessage(error, "forgotPassword"),
        });
      },
    });
  });
  const rootError = form.formState.errors.root?.message;

  return (
    <AuthShell>
      <div className="space-y-6">
        <AuthPageIntro
          icon="Shield"
          eyebrow="Account recovery"
          description="Enter the email you sign in with and we'll send you a link to choose a new password."
        />

        {sentTo ? (
          <EmptyState
            icon={<Icon name="Sms" size={20} />}
            title="Check your email"
            titleAs="h2"
            description={`If an account exists for ${sentTo}, a link to reset your password is on its way. The link expires in 30 minutes.`}
            actions={
              <>
                <MainButton href="/login" variant="primary" className="w-full">
                  Back to sign in
                </MainButton>
                <MainButton
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    requestReset.reset();
                    setSentTo(null);
                  }}
                >
                  Use a different email
                </MainButton>
              </>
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
                      title="We couldn't send the link"
                    >
                      {rootError}
                    </InlineNotice>
                  ) : null}

                  <Field className="space-y-4">
                    {Object.entries(ForgotPasswordFormSchema.properties).map(
                      ([name, field]) => (
                        <FormField
                          key={name}
                          name={name}
                          label={field["x-label"]}
                          type="email"
                          placeholder={field["x-description"]}
                        />
                      ),
                    )}
                    <MainButton
                      size="lg"
                      variant="primary"
                      type="submit"
                      isLoading={requestReset.isPending}
                      isDisabled={requestReset.isPending}
                      className="mt-1 h-11 w-full text-sm"
                    >
                      {requestReset.isPending
                        ? "Sending link..."
                        : "Send reset link"}
                    </MainButton>
                  </Field>
                </form>
              </FormProvider>
            </CardContent>
          </Card>
        )}

        {sentTo ? null : (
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
