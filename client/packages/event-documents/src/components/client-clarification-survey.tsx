"use client";

import type { PlanningIssue } from "@eventorch/api/contracts/corporate-planning";
import {
  answerValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
} from "@eventorch/event-documents/utilities/resolution-schema";
import { cn } from "@eventorch/ui/lib/utils";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import { Label } from "@eventorch/ui/primitives/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@eventorch/ui/primitives/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";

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
      <Select onValueChange={onChange} value={value}>
        <SelectTrigger
          id={controlId}
          className="w-full border-border bg-surface"
        >
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((option) => (
            <SelectItem key={String(option.value)} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  if (field.control === "RADIO_GROUP" && field.options.length > 0) {
    return (
      <RadioGroup
        id={controlId}
        aria-labelledby={`${controlId}-label`}
        onValueChange={onChange}
        value={value}
      >
        {field.options.map((option) => {
          const optionValue = String(option.value);
          return (
            <div className="flex items-center gap-2" key={optionValue}>
              <RadioGroupItem
                id={`${field.key}-${optionValue}`}
                value={optionValue}
              />
              <Label
                className="text-sm font-normal text-foreground-muted"
                htmlFor={`${field.key}-${optionValue}`}
              >
                {option.label}
              </Label>
            </div>
          );
        })}
      </RadioGroup>
    );
  }
  if (field.control === "TEXTAREA") {
    return (
      <Textarea
        id={controlId}
        className="h-28 resize-none border-border bg-surface"
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder ?? ""}
        value={value}
      />
    );
  }
  return (
    <Input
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
                  <Field className="mt-4">
                    <FieldLabel
                      id={`clarification-${question.id}-label`}
                      htmlFor={`clarification-${question.id}`}
                    >
                      {field.label}
                    </FieldLabel>
                    <ClientQuestionInput
                      field={field}
                      controlId={`clarification-${question.id}`}
                      onChange={(value) => onAnswerChange(question.id, value)}
                      value={answers[question.id] ?? ""}
                    />
                  </Field>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
