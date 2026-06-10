"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Field } from "@eventorch/ui/components/field";
import { FormField } from "@eventorch/ui/lib/inputs";
import { MainButton } from "@eventorch/ui/lib/button";
import { registerSchema, type RegisterFormData } from "../../schemas";
import { RegisterFormSchema } from "@/modules/auth";
import { AuthShell } from "../../components/auth-shell";
import { useRegisterMutation } from "../../services/use-auth-service";
import { getAuthErrorMessage } from "../../services/auth-errors";
import { cn } from "@eventorch/ui/lib/utils";

const fieldLayout: Record<string, string> = {
  organizationName: "col-span-full",
  firstName: "",
  lastName: "",
  email: "col-span-full",
  password: "col-span-full",
};

export function Register() {
  const registerOrganization = useRegisterMutation();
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

  const submitRegistration = form.handleSubmit((payload) => {
    registerOrganization.mutate(payload, {
      onError: (error) => {
        form.setError("root", {
          message: getAuthErrorMessage(error, "register"),
        });
      },
    });
  });

  const rootError = form.formState.errors.root?.message;
  const sortedFields = Object.entries(RegisterFormSchema.properties).sort(
    ([, a], [, b]) => a["x-order"] - b["x-order"],
  );

  return (
    <AuthShell>
      <div className="space-y-6">
        <div>
          <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
            Organization setup
          </div>
          <h1 className="font-serif text-[28px] font-medium tracking-[-0.01em] text-ink m-0">
            Create your organization
          </h1>
          <p className="text-ink-4 text-[13.5px] mt-1.5 m-0">
            Set up an event orchestration workspace for your team.
          </p>
        </div>

        <Card className="border border-rule rounded-lg bg-eo-card shadow-sh-2">
          <CardContent className="p-6">
            <FormProvider {...form}>
              <form onSubmit={submitRegistration} className="space-y-5">
                {rootError ? (
                  <Alert variant="destructive">
                    <AlertTitle>Unable to create organization</AlertTitle>
                    <AlertDescription>{rootError}</AlertDescription>
                  </Alert>
                ) : null}

                <Field className="grid grid-cols-2 gap-4 gap-y-5">
                  {sortedFields.map(([name, field]) => (
                    <div
                      key={name}
                      className={cn(
                        fieldLayout[name] ?? "col-span-2 sm:col-span-1",
                      )}
                    >
                      <FormField
                        name={name}
                        label={field["x-label"]}
                        type={
                          field["x-source"].type === "email"
                            ? "email"
                            : field["x-source"].type === "password"
                              ? "password"
                              : "text"
                        }
                        placeholder={field["x-description"]}
                      />
                    </div>
                  ))}
                  <div className="col-span-full">
                    <MainButton
                      size="lg"
                      variant="default"
                      type="submit"
                      disabled={registerOrganization.isPending}
                      className="bg-ink border-ink text-paper w-full h-11 text-[14px]"
                    >
                      {registerOrganization.isPending ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="inline-block w-4 h-4 rounded-full border-2 border-paper/30 border-t-paper animate-spin" />
                          Creating organization...
                        </span>
                      ) : (
                        "Create organization"
                      )}
                    </MainButton>
                  </div>
                </Field>
              </form>
            </FormProvider>
          </CardContent>
        </Card>

        <p className="text-center text-[13px] text-ink-4 m-0">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-accent font-semibold underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
