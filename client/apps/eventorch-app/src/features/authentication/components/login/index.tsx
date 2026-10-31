"use client";

import { AuthShell } from "@/features/authentication/components/auth-shell";
import {
  loginSchema,
  type LoginFormData,
} from "@/features/authentication/schemas";
import { getAuthErrorMessage } from "@/features/authentication/services/auth-errors";
import { useLoginMutation } from "@/features/authentication/services/use-auth-service";
import { useAuthContinuationHref } from "@/features/authentication/utilities/auth-continuation";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FormField } from "@eventorch/ui/components/inputs/index";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import {
  ContentPanel,
  ContentPanelBody,
} from "@eventorch/ui/components/content-panel";
import { FormControlGroup } from "@eventorch/ui/components/form-controls";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect } from "react";
import { FormProvider, useForm } from "react-hook-form";

export function Login() {
  const login = useLoginMutation();
  const registerHref = useAuthContinuationHref("/register");
  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const submit = form.handleSubmit(async (payload) => {
    form.clearErrors("root");
    try {
      await login.mutateAsync(payload);
    } catch (error) {
      form.setError("root", { message: getAuthErrorMessage(error, "login") });
    }
  });
  const rootError = form.formState.errors.root?.message;
  const pending = login.isPending || form.formState.isSubmitting;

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
      title="Sign in to your workspace"
      description="Use your planner account to continue with your organization and events."
      footer={
        <>
          New to Eventorch?{" "}
          <Link
            className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
            href={registerHref}
          >
            Create a planner organization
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
                  <InlineNotice tone="danger" role="alert">
                    <Icon name="AlertTriangle" size={16} />
                    <InlineNoticeTitle>Could not sign in</InlineNoticeTitle>
                    <InlineNoticeDescription>{rootError}</InlineNoticeDescription>
                  </InlineNotice>
                ) : null}
                <FormField
                  name="email"
                  label="Email address"
                  type="email"
                  autoComplete="username"
                  placeholder="name@organization.com"
                  disabled={pending}
                  autoFocus
                />
                <div className="flex flex-col gap-2">
                  <FormField
                    name="password"
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    disabled={pending}
                  />
                  <Link
                    className="self-end rounded-sm text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    href="/forgot-password"
                  >
                    Forgot password?
                  </Link>
                </div>
                <ActionButton
                  className="mt-1 h-11 w-full"
                  type="submit"
                  isDisabled={pending}
                  ariaLabel={pending ? "Signing in" : "Sign in"}
                >
                  {pending ? (
                    <Icon name="Loader2" size={17} className="animate-spin" />
                  ) : (
                    <Icon name="ArrowRight" size={17} />
                  )}
                  {pending ? "Signing in…" : "Sign in"}
                </ActionButton>
              </FormControlGroup>
            </form>
          </FormProvider>
        </ContentPanelBody>
      </ContentPanel>
      <ActionButton
        href="/brief-builder"
        variant="ghost"
        size="sm"
        icon={<Icon name="LucideSparkles" size={16} />}
        isLeftIconVisible
      >
        Build an event brief without an account
      </ActionButton>
    </AuthShell>
  );
}
