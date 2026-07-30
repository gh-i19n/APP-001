"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { httpClient } from "@/lib/http/http-adapter";
import { DatePicker } from "@eventorch/ui/lib/inputs";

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
};

type Screen =
  | "loading"
  | "error"
  | "expired"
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
  field,
  value,
  onChange,
  disabled,
}: {
  field: FieldSchema;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  const baseInput =
    "w-full rounded-xl border border-rule bg-eo-card px-4 py-3 text-sm text-ink placeholder:text-ink-5 focus:outline-none focus:border-ink disabled:opacity-50";

  if (field.control === "SELECT" && field.options?.length) {
    return (
      <select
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
      <div className="space-y-2">
        {field.options.map((o) => (
          <label
            key={o.value}
            className="flex items-center gap-3 cursor-pointer"
          >
            <input
              type="radio"
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              disabled={disabled}
              className="accent-ink"
            />
            <span className="text-sm text-ink-3">{o.label}</span>
          </label>
        ))}
      </div>
    );
  }

  if (field.control === "TEXTAREA") {
    return (
      <textarea
        className={`${baseInput} h-28 resize-none`}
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
        disabled={disabled}
        placeholder={field.placeholder ?? "Select date"}
        value={value}
        onChange={onChange}
      />
    );
  }

  return (
    <input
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
    <div className="min-h-screen bg-paper">
      <div className="bg-ink px-6 py-4">
        <span className="text-xs font-bold tracking-widest uppercase text-ink-3">
          eventorch
        </span>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-12">
        {screen === "loading" && (
          <div className="flex items-center justify-center py-24">
            <span className="inline-block w-6 h-6 border-2 border-ink border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {screen === "error" && (
          <div className="bg-white rounded-2xl border border-rule p-10 text-center">
            <h1 className="text-base font-semibold text-ink mb-2">
              Link not found
            </h1>
            <p className="text-sm text-ink-4 leading-relaxed max-w-sm mx-auto">
              This link is invalid or has been removed. Please ask your event
              planner to resend it.
            </p>
          </div>
        )}

        {screen === "expired" && (
          <div className="bg-white rounded-2xl border border-rule p-10 text-center">
            <h1 className="text-base font-semibold text-ink mb-2">
              Link expired
            </h1>
            <p className="text-sm text-ink-4 leading-relaxed max-w-sm mx-auto">
              This link has expired. Please ask your event planner to resend the
              question.
            </p>
          </div>
        )}

        {screen === "already-answered" && data && (
          <div className="bg-white rounded-2xl border border-rule p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-green-50 grid place-items-center mx-auto mb-4">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path
                  d="M4 10l5 5 7-8"
                  stroke="#16a34a"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h1 className="text-base font-semibold text-ink mb-2">
              Already answered
            </h1>
            <p className="text-sm text-ink-4 leading-relaxed max-w-sm mx-auto">
              You already provided an answer for this question. The planning
              team has been notified.
            </p>
            {data.eventName && (
              <p className="text-xs text-ink-5 mt-4">{data.eventName}</p>
            )}
          </div>
        )}

        {screen === "form" && data && (
          <>
            {/* Question card */}
            <div className="bg-white rounded-2xl border border-rule overflow-hidden mb-5 shadow-sm">
              <div className="bg-ink px-8 pt-8 pb-7">
                <div className="text-xs font-semibold tracking-widest uppercase text-ink-3 mb-4">
                  Planning Question &nbsp;·&nbsp; {data.eventName}
                </div>
                <p className="text-xl font-bold text-white leading-snug m-0">
                  {data.question}
                </p>
              </div>
              {data.reason && (
                <div className="px-8 py-5 border-t border-rule">
                  <div className="text-xs font-semibold tracking-widest uppercase text-ink-5 mb-2">
                    Why we need this
                  </div>
                  <p className="text-sm leading-relaxed text-ink-3 m-0">
                    {data.reason}
                  </p>
                </div>
              )}
            </div>

            {/* Answer form */}
            <div className="bg-white rounded-2xl border border-rule p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-ink mb-1">
                Your answer
              </h2>
              <p className="text-sm text-ink-4 leading-relaxed mb-5">
                Your response will be sent directly to the planning team and
                used to advance the event plan.
              </p>
              <form onSubmit={handleSubmit}>
                {field ? (
                  <div className="mb-5">
                    <label className="block text-xs font-semibold text-ink-3 mb-2">
                      {field.label}
                      {field.required && (
                        <span className="text-red-500 ml-1">*</span>
                      )}
                    </label>
                    <AnswerField
                      field={field}
                      value={value}
                      onChange={setValue}
                      disabled={submitting}
                    />
                  </div>
                ) : (
                  <textarea
                    className="w-full h-28 mb-5 rounded-xl border border-rule bg-eo-card px-4 py-3 text-sm text-ink placeholder:text-ink-5 resize-none focus:outline-none focus:border-ink"
                    placeholder="Type your answer here…"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    disabled={submitting}
                  />
                )}

                {error && <p className="text-xs text-red-600 mb-3">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting || !value.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-ink text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {submitting && (
                    <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  {submitting ? "Submitting…" : "Submit Answer"}
                </button>
              </form>
            </div>
          </>
        )}

        {screen === "done" && (
          <div className="bg-white rounded-2xl border border-rule p-10 text-center">
            <div className="w-14 h-14 rounded-full bg-green-50 grid place-items-center mx-auto mb-5">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <path
                  d="M4 11l6 6 8-10"
                  stroke="#16a34a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-ink mb-2">
              Answer submitted
            </h1>
            <p className="text-sm text-ink-4 leading-relaxed max-w-md mx-auto">
              The planning team has been notified and will review your response.
              Planning can now continue.
            </p>
            {data?.eventName && (
              <p className="text-xs text-ink-5 mt-4">{data.eventName}</p>
            )}
          </div>
        )}

        <div className="mt-8 text-center">
          <span className="text-xs text-ink-5">
            Powered by <strong className="text-ink-4">eventorch</strong>
          </span>
        </div>
      </div>
    </div>
  );
}
