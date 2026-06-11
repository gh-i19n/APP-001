"use client";

import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@eventorch/ui/components/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import type { PlanningIssue } from "../../types/corporate-planning";
import {
  answerValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
} from "./resolution-schema";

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
  onChange,
  value,
}: {
  readonly field: ResolutionFieldSchema;
  readonly onChange: (value: string) => void;
  readonly value: string;
}) {
  if (
    (field.control === "SELECT" || field.control === "MULTI_SELECT") &&
    field.options.length > 0
  ) {
    return (
      <Select onValueChange={onChange} value={value}>
        <SelectTrigger className="w-full border-rule bg-white">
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
      <RadioGroup onValueChange={onChange} value={value}>
        {field.options.map((option) => {
          const optionValue = String(option.value);
          return (
            <div className="flex items-center gap-2" key={optionValue}>
              <RadioGroupItem
                id={`${field.key}-${optionValue}`}
                value={optionValue}
              />
              <Label
                className="text-sm font-normal text-ink-3"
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
        className="h-28 resize-none border-rule bg-white"
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder ?? ""}
        value={value}
      />
    );
  }
  return (
    <Input
      className="border-rule bg-white"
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
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">
          Clarification questions
        </h2>
        <p className="m-0 mt-1 text-sm text-ink-4">
          Review answers already provided by the planning team and complete any
          remaining questions before confirming the brief.
        </p>
      </div>
      {questions.length === 0 ? (
        <div className="rounded-xl border border-rule bg-white p-5 text-sm text-ink-4">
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
                className="rounded-xl border border-rule bg-paper-2 p-5"
                key={question.id}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${
                      resolved ? "bg-green-600" : "bg-amber-500"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 text-sm font-semibold leading-snug text-ink">
                      {question.question}
                    </h3>
                    {question.reason ? (
                      <p className="m-0 mt-1 text-xs leading-relaxed text-ink-4">
                        {question.reason}
                      </p>
                    ) : null}
                  </div>
                </div>
                {resolved ? (
                  <div className="mt-4 rounded-lg bg-paper p-3">
                    <div className="text-xs font-semibold uppercase tracking-widest text-ink-5">
                      Answer
                    </div>
                    <p className="m-0 mt-1 text-sm text-ink-2">
                      {Array.isArray(resolvedValue)
                        ? resolvedValue.join(", ")
                        : String(resolvedValue ?? "Resolved")}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4">
                    <Label className="mb-2 block text-xs font-semibold text-ink-3">
                      {field.label}
                    </Label>
                    <ClientQuestionInput
                      field={field}
                      onChange={(value) => onAnswerChange(question.id, value)}
                      value={answers[question.id] ?? ""}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
