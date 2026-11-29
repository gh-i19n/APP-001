"use client";

import { httpClient } from "@/infrastructure/http/http-adapter";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type FieldSchema = {
  key: string;
  label: string;
  valueType: string;
  control: string;
  required: boolean;
  placeholder: string | null;
  options: { value: string; label: string }[];
  constraints: Record<string, unknown>;
};

type ParsedSchema = {
  field: FieldSchema;
};

type PublicData = {
  eventName: string;
  question: string;
  reason: string | null;
  answerSchemaJson: string | null;
  tokenStatus: "PENDING" | "ANSWERED";
  expired: boolean;
  closed: boolean;
};

type Screen =
  | "loading"
  | "error"
  | "expired"
  | "closed"
  | "already-answered"
  | "form"
  | "done";

async function fetchPublicData(token: string): Promise<PublicData> {
  const res = await httpClient.get<PublicData>(
    `/api/v1/public/escalations/${token}`,
  );
  if (!res || res.status >= 400) throw new Error("Not found");
  return res.data;
}

async function submitAnswer(token: string, answer: Record<string, unknown>) {
  const res = await httpClient.post<{ message?: string }>(
    `/api/v1/public/escalations/${token}/answer`,
    { answer },
  );
  if (!res || res.status >= 400) {
    throw new Error(res?.data?.message ?? "Failed to submit");
  }
}

function parseSchema(json: string | null): FieldSchema | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as ParsedSchema;
    return parsed.field ?? null;
  } catch {
    return null;
  }
}

function AnswerField({
  id,
  field,
  value,
  onChange,
  disabled,
}: {
  id: string;
  field: FieldSchema;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  const baseInput =
    "w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-foreground-muted focus:outline-none focus:border-foreground disabled:opacity-50";

  if (field.control === "SELECT" && field.options?.length) {
    return (
      <select
        id={id}
        className={baseInput}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">Select an option</option>
        {field.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.control === "RADIO" && field.options?.length) {
    return (
      <div
        className="space-y-2"
        role="radiogroup"
        aria-labelledby={`${id}-label`}
      >
        {field.options.map((o, index) => (
          <label
            key={o.value}
            className="flex items-center gap-3 cursor-pointer"
          >
            <input
              id={index === 0 ? id : undefined}
              type="radio"
              name={id}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              disabled={disabled}
              className="accent-primary"
            />
            <span className="text-sm text-foreground-muted">{o.label}</span>
          </label>
        ))}
      </div>
    );
  }

  if (field.control === "TEXTAREA") {
    return (
      <textarea
        id={id}
        className={cn(baseInput, "h-28 resize-none")}
        placeholder={field.placeholder ?? ""}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
    );
  }

  if (
    field.valueType === "NUMBER" ||
    field.valueType === "INTEGER" ||
    field.valueType === "MONEY"
  ) {
    return (
      <input
        id={id}
        type="number"
        className={baseInput}
        placeholder={field.placeholder ?? ""}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
    );
  }

  if (field.valueType === "DATE") {
    return (
      <DatePicker
        id={id}
        disabled={disabled}
        placeholder={field.placeholder ?? "Select date"}
        value={value}
        onChange={onChange}
      />
    );
  }

  return (
    <input
      id={id}
      type="text"
      className={baseInput}
      placeholder={field.placeholder ?? ""}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
    />
  );
}

export default function PlanningIssueReviewPage() {
  const { token } = useParams<{ token: string }>();
  const [screen, setScreen] = useState<Screen>("loading");
  const [data, setData] = useState<PublicData | null>(null);
  const [field, setField] = useState<FieldSchema | null>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetchPublicData(token)
      .then((d) => {
        setData(d);
        setField(parseSchema(d.answerSchemaJson));
        if (d.expired) {
          setScreen("expired");
          return;
        }
        if (d.tokenStatus === "ANSWERED") {
          setScreen("already-answered");
          return;
        }
        if (d.closed) {
          setScreen("closed");
          return;
        }
        setScreen("form");
      })
      .catch(() => setScreen("error"));
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (!value.trim()) {
      setError("Please provide an answer before submitting.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const key = field?.key ?? "value";
      await submitAnswer(token, { [key]: value });
      setScreen("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface">
      <div className="bg-foreground px-6 py-4">
        <span className="text-xs font-bold text-foreground-muted">
          eventorch
        </span>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-12">
        {screen === "loading" && (
          <div className="flex items-center justify-center py-24">
            <span className="inline-block w-6 h-6 border-2 border-foreground border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {screen === "error" && (
          <div className="bg-surface rounded-2xl border border-border p-10 text-center">
            <h1 className="text-base font-semibold text-foreground mb-2">
              Link not found
            </h1>
            <p className="text-sm text-foreground-muted leading-relaxed max-w-sm mx-auto">
              This link is invalid or has been removed. Please ask your event
              planner to resend it.
            </p>
          </div>
        )}

        {screen === "expired" && (
          <div className="bg-surface rounded-2xl border border-border p-10 text-center">
            <h1 className="text-base font-semibold text-foreground mb-2">
              Link expired
            </h1>
            <p className="text-sm text-foreground-muted leading-relaxed max-w-sm mx-auto">
              This link has expired. Please ask your event planner to resend the
              question.
            </p>
          </div>
        )}

        {screen === "closed" && (
          <div className="bg-surface rounded-2xl border border-border p-10 text-center">
            <Icon
              name="TickCircle"
              size={24}
              className="mx-auto text-success"
            />
            <h1 className="mt-3 text-base font-semibold text-foreground">
              Question settled
            </h1>
            <p className="text-sm text-foreground-muted">
              The planning team has already settled this question. No answer is
              needed.
            </p>
          </div>
        )}

        {screen === "already-answered" && data && (
          <div className="bg-surface rounded-2xl border border-border p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-success-subtle grid place-items-center mx-auto mb-4">
              <Icon name="TickCircle" size={20} />
            </div>
            <h1 className="text-base font-semibold text-foreground mb-2">
              Already answered
            </h1>
            <p className="text-sm text-foreground-muted leading-relaxed max-w-sm mx-auto">
              You already provided an answer for this question. The planning
              team has been notified.
            </p>
            {data.eventName && (
              <p className="text-xs text-foreground-muted mt-4">
                {data.eventName}
              </p>
            )}
          </div>
        )}

        {screen === "form" && data && (
          <>
            {/* Question card */}
            <div className="bg-surface rounded-2xl border border-border overflow-hidden mb-5 ">
              <div className="bg-foreground px-8 pt-8 pb-7">
                <div className="text-xs font-semibold text-foreground-muted mb-4">
                  Planning Question &nbsp;·&nbsp; {data.eventName}
                </div>
                <p className="text-xl font-bold text-inverse-foreground leading-snug m-0">
                  {data.question}
                </p>
              </div>
              {data.reason && (
                <div className="px-8 py-5 border-t border-border">
                  <div className="text-xs font-semibold text-foreground-muted mb-2">
                    Why we need this
                  </div>
                  <p className="text-sm leading-relaxed text-foreground-muted m-0">
                    {data.reason}
                  </p>
                </div>
              )}
            </div>

            {/* Answer form */}
            <div className="bg-surface rounded-2xl border border-border p-6 ">
              <h2 className="text-sm font-semibold text-foreground mb-1">
                Your answer
              </h2>
              <p className="text-sm text-foreground-muted leading-relaxed mb-5">
                Your response will be sent to the planning team for review.
              </p>
              <form onSubmit={handleSubmit}>
                {field ? (
                  <FormControl className="mb-5">
                    <FormControlLabel
                      id="planning-question-answer-label"
                      htmlFor="planning-question-answer"
                      className="text-xs font-semibold text-foreground-muted"
                    >
                      {field.label}
                      {field.required && (
                        <span className="text-danger ml-1">*</span>
                      )}
                    </FormControlLabel>
                    <AnswerField
                      id="planning-question-answer"
                      field={field}
                      value={value}
                      onChange={setValue}
                      disabled={submitting}
                    />
                  </FormControl>
                ) : (
                  <textarea
                    aria-label="Your answer"
                    className="w-full h-28 mb-5 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-foreground-muted resize-none focus:outline-none focus:border-foreground"
                    placeholder="Type your answer here…"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    disabled={submitting}
                  />
                )}

                {error && (
                  <p role="alert" className="text-xs text-danger mb-3">
                    {error}
                  </p>
                )}

                <ActionButton
                  type="submit"
                  isDisabled={submitting || !value.trim()}
                  isLoading={submitting}
                  className="rounded-lg bg-foreground px-5 py-2.5 text-xs font-semibold text-background shadow-none disabled:cursor-not-allowed"
                  variant="ghost"
                >
                  Submit Answer
                </ActionButton>
              </form>
            </div>
          </>
        )}

        {screen === "done" && (
          <div className="bg-surface rounded-2xl border border-border p-10 text-center">
            <div className="w-14 h-14 rounded-full bg-success-subtle text-success grid place-items-center mx-auto mb-5">
              <Icon name="TickCircle" size={22} />
            </div>
            <h1 className="text-xl font-semibold text-foreground mb-2">
              Answer submitted
            </h1>
            <p className="text-sm text-foreground-muted leading-relaxed max-w-md mx-auto">
              The planning team has been notified and will review your response.
              They will decide how it affects the event plan.
            </p>
            {data?.eventName && (
              <p className="text-xs text-foreground-muted mt-4">
                {data.eventName}
              </p>
            )}
          </div>
        )}

        <div className="mt-8 text-center">
          <span className="text-xs text-foreground-muted">
            Powered by{" "}
            <strong className="text-foreground-muted">eventorch</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
