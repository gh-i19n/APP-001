"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Button } from "@eventorch/ui/components/button";
import { FieldGroup } from "@eventorch/ui/components/field";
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

  return (
    <AuthShell
      eyebrow="Workspace access"
      title="Sign in to your workspace"
      description="Use your planner account to continue with your organization and events."
      footer={<>New to Eventorch? <Link className="font-semibold text-foreground underline underline-offset-4 hover:text-primary" href="/register">Create a planner organization</Link></>}
    >
      <FormProvider {...form}>
        <form onSubmit={submit} noValidate>
          <FieldGroup className="gap-5">
            {rootError ? (
              <Alert variant="destructive" role="alert">
                <AlertTitle>Could not sign in</AlertTitle>
                <AlertDescription>{rootError}</AlertDescription>
              </Alert>
            ) : null}
            <AuthField name="email" label="Email address" type="email" autoComplete="username" placeholder="name@organization.com" />
            <div className="flex flex-col gap-2">
              <AuthField name="password" label="Password" type="password" autoComplete="current-password" />
              <Link className="self-end text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary" href="/forgot-password">Forgot password?</Link>
            </div>
            <Button className="mt-1 h-11 w-full" type="submit" disabled={pending}>
              {pending ? <Icon name="Loader2" size={17} className="animate-spin" /> : <Icon name="ArrowRight" size={17} />}
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </FieldGroup>
        </form>
      </FormProvider>
    </AuthShell>
  );
}
