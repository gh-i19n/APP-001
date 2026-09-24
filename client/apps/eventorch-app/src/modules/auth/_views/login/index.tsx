"use client";

import Link from "next/link";
import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { FieldGroup } from "@eventorch/ui/components/field";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { loginSchema, type LoginFormData } from "../../schemas";
import { AuthField } from "../../components/auth-field";
import { AuthShell } from "../../components/auth-shell";
import { useLoginMutation } from "../../services/use-auth-service";
import { getAuthErrorMessage } from "../../services/auth-errors";

export function Login() {
  const login = useLoginMutation();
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
    const names = Object.keys(form.formState.errors).filter((key) => key !== "root");
    if (names.length === 0) return;
    document.getElementById(names[0])?.focus();
  }, [form.formState.errors, form.formState.isSubmitted, form.formState.isSubmitting]);

  return (
    <AuthShell
      title="Sign in to your workspace"
      description="Use your planner account to continue with your organization and events."
      footer={<>New to Eventorch? <Link className="font-semibold text-foreground underline underline-offset-4 hover:text-primary" href="/register">Create a planner organization</Link></>}
    >
      <Card className="gap-0 p-0">
        <CardContent className="p-5 sm:p-6">
          <FormProvider {...form}>
            <form onSubmit={submit} noValidate>
              <FieldGroup className="gap-5">
                {rootError ? (
                  <Alert variant="destructive" role="alert">
                    <Icon name="AlertTriangle" size={16} />
                    <AlertTitle>Could not sign in</AlertTitle>
                    <AlertDescription>{rootError}</AlertDescription>
                  </Alert>
                ) : null}
                <AuthField name="email" label="Email address" type="email" autoComplete="username" placeholder="name@organization.com" disabled={pending} autoFocus />
                <div className="flex flex-col gap-2">
                  <AuthField name="password" label="Password" type="password" autoComplete="current-password" disabled={pending} />
                  <Link className="self-end rounded-sm text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href="/forgot-password">Forgot password?</Link>
                </div>
                <MainButton className="mt-1 h-11 w-full" type="submit" isDisabled={pending} ariaLabel={pending ? "Signing in" : "Sign in"}>
                  {pending ? <Icon name="Loader2" size={17} className="animate-spin" /> : <Icon name="ArrowRight" size={17} />}
                  {pending ? "Signing in…" : "Sign in"}
                </MainButton>
              </FieldGroup>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
