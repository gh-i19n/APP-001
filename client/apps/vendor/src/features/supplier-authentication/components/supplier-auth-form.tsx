"use client";

import { supplierCategories } from "@/features/supplier-profile/config/supplier-categories";
import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { PasswordInput } from "@eventorch/ui/components/password-input";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/primitives/alert";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function SupplierAuthForm({
  mode,
  nextPath,
}: {
  mode: "login" | "register";
  nextPath?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [category, setCategory] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "register" && !category) {
      setError("Choose your main service.");
      return;
    }
    setPending(true);
    setError(null);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    try {
      const response = await fetch("/api/supplier/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ...values,
          ...(mode === "register" ? { category } : {}),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          result?.message || "Unable to continue. Please try again.",
        );
      router.replace(nextPath?.startsWith("/quote/") ? nextPath : "/workspace");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof TypeError
          ? "We could not reach Eventorch. Check your connection and try again."
          : cause instanceof Error
            ? cause.message
            : "Unable to continue. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-dvh bg-background px-5 py-10 sm:px-8 lg:py-16">
      <div className="mx-auto max-w-5xl">
        <Link
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground"
          href="/"
        >
          <span className="grid size-7 place-items-center rounded-md bg-foreground text-background">
            <Icon name="Briefcase" size={17} />
          </span>
          Eventorch
        </Link>
        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-20">
          <div className="max-w-md">
            <p className="mb-3 inline-flex items-center gap-2 text-sm text-foreground-muted">
              <Icon name="Briefcase" size={17} />
              Supplier workspace
            </p>
            <h1 className="m-0 text-3xl font-semibold tracking-tight text-foreground">
              {mode === "register"
                ? "Bring your business to Eventorch"
                : "Welcome back"}
            </h1>
            <p className="mt-4 text-base leading-7 text-foreground-muted">
              {mode === "register"
                ? "Create a business profile planners can find and contact. Your quote requests will appear together in one workspace."
                : "Open every quote request sent to your business, across events, from one place."}
            </p>
            <p className="mt-8 text-sm text-foreground-muted">
              {mode === "register"
                ? "Already registered? "
                : "New to Eventorch? "}
              <Link
                className="font-medium text-foreground underline underline-offset-4"
                href={`${mode === "register" ? "/login" : "/register"}${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
              >
                {mode === "register" ? "Sign in" : "Register your business"}
              </Link>
            </p>
          </div>
          <form
            className="min-w-0 space-y-6"
            onSubmit={submit}
            onChange={() => error && setError(null)}
          >
            {mode === "register" ? (
              <>
                <section
                  className="space-y-4"
                  aria-labelledby="business-heading"
                >
                  <h2
                    className="m-0 text-lg font-semibold"
                    id="business-heading"
                  >
                    Business details
                  </h2>
                  <Field>
                    <FieldLabel htmlFor="businessName">
                      Business name
                    </FieldLabel>
                    <Input
                      id="businessName"
                      name="businessName"
                      autoComplete="organization"
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="category">Main service</FieldLabel>
                    <Select
                      name="category"
                      value={category}
                      onValueChange={(value) => {
                        setCategory(value);
                        setError(null);
                      }}
                    >
                      <SelectTrigger
                        className="w-full"
                        id="category"
                        variant="surface"
                        aria-required="true"
                      >
                        <SelectValue placeholder="Choose a service" />
                      </SelectTrigger>
                      <SelectContent>
                        {supplierCategories.map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="location">
                      Business location
                    </FieldLabel>
                    <Input
                      id="location"
                      name="location"
                      placeholder="City and area"
                      required
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="contactEmail">
                        Public business email
                      </FieldLabel>
                      <Input
                        id="contactEmail"
                        name="contactEmail"
                        type="email"
                        autoComplete="email"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="contactPhone">
                        Public business phone
                      </FieldLabel>
                      <Input
                        id="contactPhone"
                        name="contactPhone"
                        type="tel"
                        autoComplete="tel"
                        required
                      />
                    </Field>
                  </div>
                  <Field>
                    <FieldLabel htmlFor="website">
                      Website (optional)
                    </FieldLabel>
                    <Input
                      id="website"
                      name="website"
                      type="url"
                      placeholder="https://"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="description">
                      What do you provide? (optional)
                    </FieldLabel>
                    <Textarea
                      id="description"
                      name="description"
                      rows={3}
                      placeholder="Describe your services and coverage"
                    />
                  </Field>
                  <p className="text-sm text-foreground-muted">
                    Planners on Eventorch can see these business details and use
                    them to contact you.
                  </p>
                </section>
                <section
                  className="space-y-4 pt-4"
                  aria-labelledby="account-heading"
                >
                  <h2
                    className="m-0 text-lg font-semibold"
                    id="account-heading"
                  >
                    Your account
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="firstName">First name</FieldLabel>
                      <Input
                        id="firstName"
                        name="firstName"
                        autoComplete="given-name"
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="lastName">Last name</FieldLabel>
                      <Input
                        id="lastName"
                        name="lastName"
                        autoComplete="family-name"
                        required
                      />
                    </Field>
                  </div>
                </section>
              </>
            ) : null}
            <Field>
              <FieldLabel htmlFor="email">Account email</FieldLabel>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <PasswordInput
                id="password"
                name="password"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                minLength={mode === "register" ? 8 : undefined}
                maxLength={mode === "register" ? 72 : undefined}
                required
              />
            </Field>
            {mode === "login" ? (
              <Link
                className="block text-right text-sm font-medium text-foreground underline underline-offset-4"
                href="/forgot-password"
              >
                Forgot password?
              </Link>
            ) : null}
            {error ? (
              <Alert variant="destructive" role="alert">
                <AlertTitle>
                  Could not {mode === "register" ? "create account" : "sign in"}
                </AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <Button className="h-11 w-full" disabled={pending} type="submit">
              <Icon
                name={
                  pending
                    ? "Loader2"
                    : mode === "register"
                      ? "Briefcase"
                      : "ArrowRight"
                }
                size={16}
                className={pending ? "animate-spin" : undefined}
              />
              {pending
                ? "Please wait…"
                : mode === "register"
                  ? "Create supplier account"
                  : "Sign in"}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
