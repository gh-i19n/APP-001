"use client";

import { AuthShell } from "@/features/authentication/components/auth-shell";
import {
  registerSchema,
  type RegisterFormData,
} from "@/features/authentication/schemas";
import { getAuthErrorMessage } from "@/features/authentication/services/auth-errors";
import {
  AccountCreatedSessionError,
  useRegisterMutation,
} from "@/features/authentication/services/use-auth-service";
import { useAuthContinuationHref } from "@/features/authentication/utilities/auth-continuation";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { FormField } from "@eventorch/ui/components/inputs/index";

import {
  ContentPanel,
  ContentPanelBody,
} from "@eventorch/ui/components/content-panel";
import { FormControlGroup } from "@eventorch/ui/components/form-controls";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

export function Register() {
  const register = useRegisterMutation();
  const loginHref = useAuthContinuationHref("/login");
  const [createdWithoutSession, setCreatedWithoutSession] = useState(false);
  const form = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organizationName: "",
      firstName: "",
      lastName: "",
      email: "",
      password: "",
    },
  });

  const submit = form.handleSubmit(async (payload) => {
    form.clearErrors("root");
    try {
      await register.mutateAsync(payload);
    } catch (error) {
      if (error instanceof AccountCreatedSessionError)
        setCreatedWithoutSession(true);
      form.setError("root", {
        message: getAuthErrorMessage(error, "register"),
      });
    }
  });
  const rootError = form.formState.errors.root?.message;
  const pending = register.isPending || form.formState.isSubmitting;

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
      title="Create your organization"
      description="Set up a planning workspace for your team. You can invite colleagues after you sign in."
      footer={
        <>
          Already have an account?{" "}
          <Link
            className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
            href={loginHref}
          >
            Sign in
          </Link>
        </>
      }
    >
      <ContentPanel className="gap-0 p-0">
        <ContentPanelBody className="p-5 sm:p-6">
          <FormProvider {...form}>
            <form onSubmit={submit} noValidate>
              <FormControlGroup className="gap-5">
                {rootError ? (
                  <InlineNotice
                    tone={createdWithoutSession ? "info" : "danger"}
                    role={createdWithoutSession ? "status" : "alert"}
                  >
                    <Icon
                      name={createdWithoutSession ? "Info" : "AlertTriangle"}
                      size={16}
                    />
                    <InlineNoticeTitle>
                      {createdWithoutSession
                        ? "Organization created"
                        : "Could not create organization"}
                    </InlineNoticeTitle>
                    <InlineNoticeDescription>
                      {rootError}{" "}
                      {createdWithoutSession ? (
                        <Link className="underline" href={loginHref}>
                          Go to sign in
                        </Link>
                      ) : null}
                    </InlineNoticeDescription>
                  </InlineNotice>
                ) : null}
                <FormField
                  name="organizationName"
                  label="Organization name"
                  autoComplete="organization"
                  placeholder="Your company or team"
                  disabled={pending}
                  autoFocus
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    name="firstName"
                    label="First name"
                    autoComplete="given-name"
                    placeholder="e.g. Jane"
                    disabled={pending}
                  />
                  <FormField
                    name="lastName"
                    label="Last name"
                    autoComplete="family-name"
                    placeholder="e.g. Smith"
                    disabled={pending}
                  />
                </div>
                <FormField
                  name="email"
                  label="Work email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@organization.com"
                  disabled={pending}
                />
                <FormField
                  name="password"
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  description="Use at least 8 characters. A longer, unique password is safer."
                  descriptionClassName="text-[10px]"
                  disabled={pending}
                />
                <InlineNotice tone="info" title="One account, one workspace">
                  <InlineNoticeDescription className="text-[11px] leading-4">
                    Your details create the organization owner account. Use a
                    work email you can access for recovery.
                  </InlineNoticeDescription>
                </InlineNotice>
                <ActionButton
                  className="mt-1 h-11 w-full"
                  type="submit"
                  isDisabled={pending || createdWithoutSession}
                  ariaLabel={
                    pending ? "Creating organization" : "Create organization"
                  }
                >
                  {pending ? (
                    <Icon name="Loader2" size={17} className="animate-spin" />
                  ) : (
                    <Icon name="ArrowRight" size={17} />
                  )}
                  {pending ? "Creating organization…" : "Create organization"}
                </ActionButton>
              </FormControlGroup>
            </form>
          </FormProvider>
        </ContentPanelBody>
      </ContentPanel>
    </AuthShell>
  );
}
