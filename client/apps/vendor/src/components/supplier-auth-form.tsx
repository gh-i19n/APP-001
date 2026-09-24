"use client";

import { Button } from "@eventorch/ui/components/button";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Input } from "@eventorch/ui/components/input";
import { PasswordInput } from "@eventorch/ui/components/password-input";
import { Label } from "@eventorch/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { supplierCategories } from "../lib/supplier-categories";

function Field({ name, label, type = "text", required = true, autoComplete, placeholder }: {
  name: string; label: string; type?: string; required?: boolean;
  autoComplete?: string; placeholder?: string;
}) {
  return <div className="space-y-1.5">
    <Label htmlFor={name}>{label}</Label>
    {type === "password" ? <PasswordInput id={name} name={name} autoComplete={autoComplete}
      placeholder={placeholder} required={required} minLength={8} maxLength={72} />
      : <Input id={name} name={name} type={type} autoComplete={autoComplete}
        placeholder={placeholder} required={required} />}
  </div>;
}

export function SupplierAuthForm({ mode, nextPath }: { mode: "login" | "register"; nextPath?: string }) {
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
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch("/api/supplier/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, ...values, ...(mode === "register" ? { category } : {}) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to continue. Please try again.");
      router.replace(nextPath?.startsWith("/quote/") ? nextPath : "/workspace");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof TypeError ? "We could not reach Eventorch. Check your connection and try again."
        : cause instanceof Error ? cause.message : "Unable to continue. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <main className="min-h-dvh bg-background px-5 py-10 sm:px-8 lg:py-16">
    <div className="mx-auto max-w-5xl">
      <Link className="inline-flex items-center gap-2 text-sm font-semibold text-foreground" href="/">
        <span className="grid size-7 place-items-center rounded-md bg-foreground text-background"><Icon name="Briefcase" size={17} /></span>
        Eventorch
      </Link>
      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-20">
        <div className="max-w-md">
          <p className="mb-3 inline-flex items-center gap-2 text-sm text-foreground-muted">
            <Icon name="Briefcase" size={17} />Supplier workspace
          </p>
          <h1 className="m-0 text-3xl font-semibold tracking-tight text-foreground">
            {mode === "register" ? "Bring your business to Eventorch" : "Welcome back"}
          </h1>
          <p className="mt-4 text-base leading-7 text-foreground-muted">
            {mode === "register"
              ? "Create a business profile planners can find and contact. Your quote requests will appear together in one workspace."
              : "Open every quote request sent to your business, across events, from one place."}
          </p>
          <p className="mt-8 text-sm text-foreground-muted">
            {mode === "register" ? "Already registered? " : "New to Eventorch? "}
            <Link className="font-medium text-foreground underline underline-offset-4"
              href={`${mode === "register" ? "/login" : "/register"}${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`}>
              {mode === "register" ? "Sign in" : "Register your business"}
            </Link>
          </p>
        </div>
        <form className="min-w-0 space-y-6" onSubmit={submit} onChange={() => error && setError(null)}>
          {mode === "register" ? <>
            <section className="space-y-4" aria-labelledby="business-heading">
              <h2 className="m-0 text-lg font-semibold" id="business-heading">Business details</h2>
              <Field name="businessName" label="Business name" autoComplete="organization" />
              <div className="space-y-1.5">
                <Label htmlFor="category">Main service</Label>
                <Select name="category" value={category} onValueChange={(value) => { setCategory(value); setError(null); }}>
                  <SelectTrigger className="w-full" id="category" size="lg" variant="surface" aria-required="true">
                    <SelectValue placeholder="Choose a service" />
                  </SelectTrigger>
                  <SelectContent>
                    {supplierCategories.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Field name="location" label="Business location" placeholder="City and area" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="contactEmail" label="Public business email" type="email" autoComplete="email" />
                <Field name="contactPhone" label="Public business phone" type="tel" autoComplete="tel" />
              </div>
              <Field name="website" label="Website (optional)" type="url" required={false} placeholder="https://" />
              <div className="space-y-1.5">
                <Label htmlFor="description">What do you provide? (optional)</Label>
                <Textarea id="description" name="description" rows={3} placeholder="Describe your services and coverage" />
              </div>
              <p className="text-sm text-foreground-muted">Planners on Eventorch can see these business details and use them to contact you.</p>
            </section>
            <section className="space-y-4 pt-4" aria-labelledby="account-heading">
              <h2 className="m-0 text-lg font-semibold" id="account-heading">Your account</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="firstName" label="First name" autoComplete="given-name" />
                <Field name="lastName" label="Last name" autoComplete="family-name" />
              </div>
            </section>
          </> : null}
          <Field name="email" label="Account email" type="email" autoComplete="username" />
          <Field name="password" label="Password" type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"} />
          {mode === "login" ? <Link className="block text-right text-sm font-medium text-foreground underline underline-offset-4" href="/forgot-password">Forgot password?</Link> : null}
          {error ? <Alert variant="destructive" role="alert"><AlertTitle>Could not {mode === "register" ? "create account" : "sign in"}</AlertTitle><AlertDescription>{error}</AlertDescription></Alert> : null}
          <Button className="h-11 w-full" disabled={pending} type="submit">
            <Icon name={pending ? "Loader2" : mode === "register" ? "Briefcase" : "ArrowRight"} size={16} className={pending ? "animate-spin" : undefined} />
            {pending ? "Please wait…" : mode === "register" ? "Create supplier account" : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  </main>;
}
