"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Button } from "@eventorch/ui/components/button";
import { FieldGroup } from "@eventorch/ui/components/field";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { registerSchema, type RegisterFormData } from "../../schemas";
import { AuthField } from "../../components/auth-field";
import { AuthShell } from "../../components/auth-shell";
import { AccountCreatedSessionError, useRegisterMutation } from "../../services/use-auth-service";
import { getAuthErrorMessage } from "../../services/auth-errors";
import { useState } from "react";

export function Register() {
  const register = useRegisterMutation();
  const [createdWithoutSession, setCreatedWithoutSession] = useState(false);
  const form = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { organizationName: "", firstName: "", lastName: "", email: "", password: "" },
  });

  const submit = form.handleSubmit(async (payload) => {
    form.clearErrors("root");
    try {
      await register.mutateAsync(payload);
    } catch (error) {
      if (error instanceof AccountCreatedSessionError) setCreatedWithoutSession(true);
      form.setError("root", { message: getAuthErrorMessage(error, "register") });
    }
  });
  const rootError = form.formState.errors.root?.message;
  const pending = register.isPending || form.formState.isSubmitting;

  return (
    <AuthShell
      eyebrow="Planner registration"
      title="Create your organization"
      description="Set up a planning workspace for your team. You can invite colleagues after you sign in."
      footer={<>Already have an account? <Link className="font-semibold text-foreground underline underline-offset-4 hover:text-primary" href="/login">Sign in</Link></>}
    >
      <FormProvider {...form}>
        <form onSubmit={submit} noValidate>
          <FieldGroup className="gap-5">
            {rootError ? (
              <Alert variant="destructive" role="alert">
                <AlertTitle>{createdWithoutSession ? "Organization created" : "Could not create organization"}</AlertTitle>
                <AlertDescription>{rootError} {createdWithoutSession ? <Link className="underline" href="/login">Go to sign in</Link> : null}</AlertDescription>
              </Alert>
            ) : null}
            <AuthField name="organizationName" label="Organization name" autoComplete="organization" placeholder="Your company or team" />
            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField name="firstName" label="First name" autoComplete="given-name" />
              <AuthField name="lastName" label="Last name" autoComplete="family-name" />
            </div>
            <AuthField name="email" label="Work email" type="email" autoComplete="email" placeholder="name@organization.com" />
            <AuthField name="password" label="Password" type="password" autoComplete="new-password" description="Use at least 8 characters. A longer, unique password is safer." />
            <Button className="mt-1 h-11 w-full" type="submit" disabled={pending || createdWithoutSession}>
              {pending ? <Icon name="Loader2" size={17} className="animate-spin" /> : <Icon name="ArrowRight" size={17} />}
              {pending ? "Creating organization…" : "Create organization"}
            </Button>
          </FieldGroup>
        </form>
      </FormProvider>
    </AuthShell>
  );
}
