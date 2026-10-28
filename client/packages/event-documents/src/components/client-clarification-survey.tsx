"use client";

import type { PlanningIssue } from "@eventorch/api/contracts/corporate-planning";
import {
  answerValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
} from "@eventorch/event-documents/utilities/resolution-schema";
import { cn } from "@eventorch/ui/lib/utils";
import { ChoiceGroup } from "@eventorch/ui/components/choice-group";
import {
  FormControl,
  FormControlLabel,
  TextAreaInput,
  TextInput,
} from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";

interface ClientClarificationSurveyProps {
  readonly answers: Readonly<Record<string, string>>;
  readonly onAnswerChange: (issueId: string, value: string) => void;
  readonly questions: readonly PlanningIssue[];
}

function questionField(question: PlanningIssue): ResolutionFieldSchema {
  return (
    parseResolutionSchema(question.answerSchemaJson)?.field ?? {
      key: "value",
      label: question.question,
      valueType: "STRING",
      control: "TEXTAREA",
      required: true,
      placeholder: "Enter your answer",
      options: [],
      constraints: {},
    }
  );
}

function ClientQuestionInput({
  field,
  controlId,
  onChange,
  value,
}: {
  readonly field: ResolutionFieldSchema;
  readonly controlId: string;
  readonly onChange: (value: string) => void;
  readonly value: string;
}) {
  if (
    (field.control === "SELECT" || field.control === "MULTI_SELECT") &&
    field.options.length > 0
  ) {
    return (
      <SelectControl onValueChange={onChange} value={value}>
        <SelectControlTrigger
          id={controlId}
          className="w-full border-border bg-surface"
        >
          <SelectControlValue placeholder="Select an option" />
        </SelectControlTrigger>
        <SelectControlContent>
          {field.options.map((option) => (
            <SelectControlItem
              key={String(option.value)}
              value={String(option.value)}
            >
              {option.label}
            </SelectControlItem>
          ))}
        </SelectControlContent>
      </SelectControl>
    );
  }
  if (field.control === "RADIO_GROUP" && field.options.length > 0) {
    return (
      <ChoiceGroup
        id={controlId}
        labelledBy={`${controlId}-label`}
        onValueChange={onChange}
        options={field.options.map((option) => ({
          value: String(option.value),
          label: option.label,
        }))}
        value={value}
      />
    );
  }
  if (field.control === "TEXTAREA") {
    return (
      <TextAreaInput
        id={controlId}
        className="h-28 resize-none border-border bg-surface"
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder ?? ""}
        value={value}
      />
    );
  }
  return (
    <TextInput
      id={controlId}
      className="border-border bg-surface"
      onChange={(event) => onChange(event.target.value)}
      placeholder={field.placeholder ?? ""}
      type={
        field.valueType === "DATE"
          ? "date"
          : ["NUMBER", "INTEGER", "MONEY"].includes(field.valueType)
            ? "number"
            : "text"
      }
      value={value}
    />
  );
}

export function ClientClarificationSurvey({
  answers,
  onAnswerChange,
  questions,
}: ClientClarificationSurveyProps) {
  return (
    <section>
      <div className="mb-4">
        <h2 className="m-0 text-2xl font-medium text-foreground">
          Clarification questions
        </h2>
        <p className="m-0 mt-1 text-sm text-foreground-muted">
          Review answers already provided by the planning team and complete any
          remaining questions before confirming the brief.
        </p>
      </div>
      {questions.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-5 text-sm text-foreground-muted">
          No clarification questions remain.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {questions.map((question) => {
            const resolved = !["OPEN", "REOPENED", "ESCALATED"].includes(
              question.status,
            );
            const field = questionField(question);
            const resolvedValue = resolved
              ? answerValue(question.answerJson, field.key)
              : null;
            return (
              <article
                className="rounded-xl border border-border bg-surface-subtle p-5"
                key={question.id}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      resolved ? "bg-success" : "bg-warning",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 text-sm font-semibold leading-snug text-foreground">
                      {question.question}
                    </h3>
                    {question.reason ? (
                      <p className="m-0 mt-1 text-xs leading-relaxed text-foreground-muted">
                        {question.reason}
                      </p>
                    ) : null}
                  </div>
                </div>
                {resolved ? (
                  <div className="mt-4 rounded-lg bg-surface p-3">
                    <div className="text-xs font-semibold text-foreground-muted">
                      Answer
                    </div>
                    <p className="m-0 mt-1 text-sm text-foreground">
                      {Array.isArray(resolvedValue)
                        ? resolvedValue.join(", ")
                        : String(resolvedValue ?? "Resolved")}
                    </p>
                  </div>
                ) : (
                  <FormControl className="mt-4">
                    <FormControlLabel
                      id={`clarification-${question.id}-label`}
                      htmlFor={`clarification-${question.id}`}
                    >
                      {field.label}
                    </FormControlLabel>
                    <ClientQuestionInput
                      field={field}
                      controlId={`clarification-${question.id}`}
                      onChange={(value) => onAnswerChange(question.id, value)}
                      value={answers[question.id] ?? ""}
                    />
                  </FormControl>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
