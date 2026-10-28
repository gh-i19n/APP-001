"use client";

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
  FormControlDescription,
  FormControlError,
  FormControlGroup,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import Link from "next/link";
import { useState, type FormEvent } from "react";

export function SupplierPasswordRecovery({ token }: { token?: string }) {
  const resetting = token !== undefined;
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (
      resetting &&
      (password.length < 8 || password.length > 72 || password !== confirm)
    ) {
      setError(
        password !== confirm
          ? "Passwords do not match."
          : "Use 8 to 72 characters for your new password.",
      );
      return;
    }
    setPending(true);
    setError(null);
    const body = resetting
      ? { token, password }
      : { email: new FormData(event.currentTarget).get("email") };
    try {
      const response = await fetch("/api/supplier/password-recovery", {
        method: resetting ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          result?.message ||
            "Password recovery is unavailable. Try again later.",
        );
      setPassword("");
      setConfirm("");
      setComplete(true);
    } catch (cause) {
      setError(
        cause instanceof TypeError
          ? "We could not reach Eventorch. Check your connection and try again."
          : cause instanceof Error
            ? cause.message
            : "Password recovery is unavailable. Try again later.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-dvh bg-background px-5 py-10 text-foreground sm:px-8 lg:py-16">
      <div className="mx-auto max-w-md">
        <Link
          className="inline-flex items-center gap-2 rounded-md font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href="/"
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Icon name="Briefcase" size={18} />
          </span>
          Eventorch supplier
        </Link>
        <div className="mt-14">
          <p className="m-0 text-xs font-semibold uppercase tracking-widest text-foreground-muted">
            Account recovery
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            {complete && resetting
              ? "Password updated"
              : resetting
                ? "Choose a new password"
                : "Reset your password"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-foreground-muted">
            {complete && resetting
              ? "Existing sessions have ended. Sign in with your new password."
              : resetting
                ? "Choose a new password for your supplier account."
                : "Enter your account email. We'll send a link if the account exists."}
          </p>
        </div>
        <div className="mt-8">
          {resetting && !token ? (
            <InlineNotice tone="danger" role="alert">
              <InlineNoticeTitle>Reset link missing</InlineNoticeTitle>
              <InlineNoticeDescription>
                <Link href="/forgot-password" className="underline">
                  Request a new link
                </Link>
                .
              </InlineNoticeDescription>
            </InlineNotice>
          ) : complete ? (
            <InlineNotice role="status">
              <Icon name="MailOpen" size={18} />
              <InlineNoticeTitle>
                {resetting ? "Password updated" : "Check your email"}
              </InlineNoticeTitle>
              <InlineNoticeDescription>
                {resetting
                  ? "You can now sign in."
                  : "If an account exists for that address, a reset link is on its way. It expires in 30 minutes."}
              </InlineNoticeDescription>
            </InlineNotice>
          ) : (
            <form onSubmit={submit}>
              <FormControlGroup className="gap-5">
                {error ? (
                  <InlineNotice tone="danger" role="alert">
                    <InlineNoticeTitle>
                      Could not{" "}
                      {resetting ? "reset password" : "send a reset link"}
                    </InlineNoticeTitle>
                    <InlineNoticeDescription>
                      {error}{" "}
                      {resetting ? (
                        <Link className="underline" href="/forgot-password">
                          Request another link
                        </Link>
                      ) : null}
                    </InlineNoticeDescription>
                  </InlineNotice>
                ) : null}
                {resetting ? (
                  <>
                    <FormControl data-invalid={Boolean(error)}>
                      <FormControlLabel htmlFor="password">
                        New password
                      </FormControlLabel>
                      <PasswordInput
                        id="password"
                        name="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={8}
                        maxLength={72}
                        required
                      />
                      <FormControlDescription>
                        Use 8 to 72 characters and a unique password.
                      </FormControlDescription>
                    </FormControl>
                    <FormControl data-invalid={Boolean(error)}>
                      <FormControlLabel htmlFor="confirm">
                        Confirm new password
                      </FormControlLabel>
                      <PasswordInput
                        id="confirm"
                        name="confirm"
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                          error ? "recovery-field-error" : undefined
                        }
                        required
                      />
                      {error ? (
                        <FormControlError id="recovery-field-error">
                          {error}
                        </FormControlError>
                      ) : null}
                    </FormControl>
                  </>
                ) : (
                  <FormControl>
                    <FormControlLabel htmlFor="email">
                      Email address
                    </FormControlLabel>
                    <TextInput
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="name@business.com"
                    />
                  </FormControl>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={pending}
                >
                  <Icon
                    name={pending ? "Loader2" : "ArrowRight"}
                    size={17}
                    className={pending ? "animate-spin" : undefined}
                  />
                  {pending
                    ? "Please wait…"
                    : resetting
                      ? "Update password"
                      : "Send reset link"}
                </Button>
              </FormControlGroup>
            </form>
          )}
          <Link
            className="mt-7 inline-block text-sm font-semibold underline underline-offset-4"
            href="/login"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
