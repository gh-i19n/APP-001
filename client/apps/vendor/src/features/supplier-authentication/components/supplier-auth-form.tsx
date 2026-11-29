"use client";

import { supplierCategories } from "@/features/supplier-profile/config/supplier-categories";
import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { PasswordInput } from "@eventorch/ui/components/password-input";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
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
                  <FormControl>
                    <FormControlLabel htmlFor="businessName">
                      Business name
                    </FormControlLabel>
                    <TextInput
                      id="businessName"
                      name="businessName"
                      autoComplete="organization"
                      required
                    />
                  </FormControl>
                  <FormControl>
                    <FormControlLabel htmlFor="category">
                      Main service
                    </FormControlLabel>
                    <SelectControl
                      name="category"
                      value={category}
                      onValueChange={(value) => {
                        setCategory(value);
                        setError(null);
                      }}
                    >
                      <SelectControlTrigger
                        className="w-full"
                        id="category"
                        variant="surface"
                        aria-required="true"
                      >
                        <SelectControlValue placeholder="Choose a service" />
                      </SelectControlTrigger>
                      <SelectControlContent>
                        {supplierCategories.map(([value, label]) => (
                          <SelectControlItem key={value} value={value}>
                            {label}
                          </SelectControlItem>
                        ))}
                      </SelectControlContent>
                    </SelectControl>
                  </FormControl>
                  <FormControl>
                    <FormControlLabel htmlFor="location">
                      Business location
                    </FormControlLabel>
                    <TextInput
                      id="location"
                      name="location"
                      placeholder="City and area"
                      required
                    />
                  </FormControl>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormControl>
                      <FormControlLabel htmlFor="contactEmail">
                        Public business email
                      </FormControlLabel>
                      <TextInput
                        id="contactEmail"
                        name="contactEmail"
                        type="email"
                        autoComplete="email"
                        required
                      />
                    </FormControl>
                    <FormControl>
                      <FormControlLabel htmlFor="contactPhone">
                        Public business phone
                      </FormControlLabel>
                      <TextInput
                        id="contactPhone"
                        name="contactPhone"
                        type="tel"
                        autoComplete="tel"
                        required
                      />
                    </FormControl>
                  </div>
                  <FormControl>
                    <FormControlLabel htmlFor="website">
                      Website (optional)
                    </FormControlLabel>
                    <TextInput
                      id="website"
                      name="website"
                      type="url"
                      placeholder="https://"
                    />
                  </FormControl>
                  <FormControl>
                    <FormControlLabel htmlFor="description">
                      What do you provide? (optional)
                    </FormControlLabel>
                    <TextAreaInput
                      id="description"
                      name="description"
                      rows={3}
                      placeholder="Describe your services and coverage"
                    />
                  </FormControl>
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
                    <FormControl>
                      <FormControlLabel htmlFor="firstName">
                        First name
                      </FormControlLabel>
                      <TextInput
                        id="firstName"
                        name="firstName"
                        autoComplete="given-name"
                        required
                      />
                    </FormControl>
                    <FormControl>
                      <FormControlLabel htmlFor="lastName">
                        Last name
                      </FormControlLabel>
                      <TextInput
                        id="lastName"
                        name="lastName"
                        autoComplete="family-name"
                        required
                      />
                    </FormControl>
                  </div>
                </section>
              </>
            ) : null}
            <FormControl>
              <FormControlLabel htmlFor="email">Account email</FormControlLabel>
              <TextInput
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="password">Password</FormControlLabel>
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
            </FormControl>
            {mode === "login" ? (
              <Link
                className="block text-right text-sm font-medium text-foreground underline underline-offset-4"
                href="/forgot-password"
              >
                Forgot password?
              </Link>
            ) : null}
            {error ? (
              <InlineNotice tone="danger" role="alert">
                <InlineNoticeTitle>
                  Could not {mode === "register" ? "create account" : "sign in"}
                </InlineNoticeTitle>
                <InlineNoticeDescription>{error}</InlineNoticeDescription>
              </InlineNotice>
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
