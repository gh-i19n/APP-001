"use client";

import {
  riskDecisionLabel,
  riskQueueHeadline,
  riskSourceLabel,
  riskStatusLabel,
} from "@/features/risk-management/utilities/risk-presentation";
import type {
  EventRisk,
  EventRiskStatus,
} from "@eventorch/api/contracts/event-risk";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerDateTime } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  FormControl,
  FormControlDescription,
  FormControlGroup,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlGroup,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";

interface RiskReviewContentProperties {
  readonly risk: EventRisk;
  readonly personName: string;
  readonly packageName: string | null;
  readonly evidence: string | null;
  readonly choices: readonly EventRiskStatus[];
  readonly decision: EventRiskStatus | "";
  readonly note: string;
  readonly noteError: string | null;
  readonly decisionErrors: readonly string[];
  readonly pending: boolean;
  readonly onDecisionChange: (status: EventRiskStatus) => void;
  readonly onNoteChange: (note: string) => void;
}

export function RiskReviewContent({
  risk,
  personName,
  packageName,
  evidence,
  choices,
  decision,
  note,
  noteError,
  decisionErrors,
  pending,
  onDecisionChange,
  onNoteChange,
}: RiskReviewContentProperties) {
  const viewerTime = useViewerDateTimeContext();
  const validationMessages = [
    ...(noteError ? [noteError] : []),
    ...decisionErrors,
  ];

  return (
    <div className={cn("flex flex-col gap-6")}>
      <div className={cn("flex flex-col gap-3")}>
        <div className={cn("flex flex-wrap items-center gap-2")}>
          <StatusPill variant="secondary">{riskStatusLabel(risk.status)}</StatusPill>
          <span className={cn("text-xs text-foreground-muted")}>
            {riskSourceLabel(risk)}
          </span>
        </div>
        <h3 className={cn("m-0 text-base font-medium leading-6")}>
          {riskQueueHeadline(risk)}
        </h3>
        <p className={cn("m-0 text-sm text-foreground-muted")}>
          {packageName ?? "Event-wide risk"}
        </p>
      </div>
      <dl
        className={cn(
          "grid grid-cols-2 gap-4 rounded-md bg-surface-subtle p-4 sm:grid-cols-4",
        )}
      >
        <div>
          <dt className={cn("text-xs text-foreground-muted")}>Likelihood</dt>
          <dd className={cn("mt-1 text-sm capitalize")}>
            {risk.likelihood.toLowerCase()}
          </dd>
        </div>
        <div>
          <dt className={cn("text-xs text-foreground-muted")}>Impact</dt>
          <dd className={cn("mt-1 text-sm capitalize")}>
            {risk.impact.toLowerCase()}
          </dd>
        </div>
        <div>
          <dt className={cn("text-xs text-foreground-muted")}>Owner</dt>
          <dd className={cn("mt-1 text-sm")}>{personName}</dd>
        </div>
        <div>
          <dt className={cn("text-xs text-foreground-muted")}>Next review</dt>
          <dd className={cn("mt-1 text-sm")}>
            {risk.reviewDueDate ?? "Not set"}
          </dd>
        </div>
      </dl>
      <div className={cn("flex flex-col gap-5 text-sm leading-6")}>
        <section className={cn("flex flex-col gap-1")}>
          <h4 className={cn("m-0 text-sm font-medium")}>What could happen</h4>
          <p className={cn("m-0 text-foreground-muted")}>{risk.risk}</p>
        </section>
        {evidence ? (
          <section className={cn("flex flex-col gap-1")}>
            <h4 className={cn("m-0 text-sm font-medium")}>
              Why it was flagged
            </h4>
            <p className={cn("m-0 text-foreground-muted")}>{evidence}</p>
            {risk.confidence ? (
              <p className={cn("m-0 text-xs text-foreground-muted")}>
                Signal confidence: {risk.confidence.toLowerCase()}
              </p>
            ) : null}
          </section>
        ) : null}
        <section className={cn("grid gap-5 sm:grid-cols-2")}>
          <div className={cn("flex flex-col gap-1")}>
            <h4 className={cn("m-0 text-sm font-medium")}>Watch for</h4>
            <p className={cn("m-0 text-foreground-muted")}>
              {risk.triggerCondition ?? "No trigger recorded."}
            </p>
          </div>
          <div className={cn("flex flex-col gap-1")}>
            <h4 className={cn("m-0 text-sm font-medium")}>Planned response</h4>
            <p className={cn("m-0 text-foreground-muted")}>
              {risk.mitigation ?? "No response recorded."}
            </p>
          </div>
        </section>
      </div>
      {risk.decisions.length ? (
        <details className={cn("text-sm")}>
          <summary className={cn("cursor-pointer font-medium")}>
            Decision history · {risk.decisions.length}
          </summary>
          <ol className={cn("mt-3 flex flex-col gap-3 text-foreground-muted")}>
            {risk.decisions.map((entry, index) => (
              <li key={`${entry.createdAt}-${index}`}>
                {formatViewerDateTime(entry.createdAt, undefined, viewerTime) ??
                  "Time unavailable"}
                :{" "}
                {entry.fromStatus
                  ? riskStatusLabel(entry.fromStatus)
                  : "Created"}{" "}
                → {riskStatusLabel(entry.toStatus)}
                {entry.reason ? ` — ${entry.reason}` : ""}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      {choices.length ? (
        <FormControlGroup className={cn("gap-4")}>
          {validationMessages.length ? (
            <InlineNotice id="risk-decision-validation" role="alert" tone="warning">
              <InlineNoticeTitle>Before you can continue</InlineNoticeTitle>
              <InlineNoticeDescription>
                <ul className={cn("m-0 list-disc pl-5")}>
                  {validationMessages.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </InlineNoticeDescription>
            </InlineNotice>
          ) : null}
          <FormControl>
            <FormControlLabel id="risk-decision-label">Decision</FormControlLabel>
            <SelectControl
              disabled={pending}
              value={decision}
              onValueChange={(value) =>
                onDecisionChange(value as EventRiskStatus)
              }
            >
              <SelectControlTrigger
                aria-labelledby="risk-decision-label"
                className={cn("w-full")}
              >
                <SelectControlValue placeholder="Choose how to handle this risk" />
              </SelectControlTrigger>
              <SelectControlContent>
                <SelectControlGroup>
                  {choices.map((choice) => (
                    <SelectControlItem key={choice} value={choice}>
                      {riskDecisionLabel(choice, risk.status === "CANDIDATE")}
                    </SelectControlItem>
                  ))}
                </SelectControlGroup>
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="risk-decision-note">Decision note</FormControlLabel>
            <TextAreaInput
              id="risk-decision-note"
              maxLength={2000}
              value={note}
              disabled={pending}
              required
              aria-required="true"
              aria-invalid={noteError ? true : undefined}
              aria-describedby={
                noteError ? "risk-decision-validation" : undefined
              }
              onChange={(event) => onNoteChange(event.target.value)}
              placeholder="Explain why you are making this decision"
            />
            <FormControlDescription>Required to save your decision.</FormControlDescription>
          </FormControl>
        </FormControlGroup>
      ) : null}
    </div>
  );
}
