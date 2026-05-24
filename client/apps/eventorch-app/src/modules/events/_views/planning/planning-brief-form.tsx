"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Card } from "@eventorch/ui/components/card";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import type {
  PlanningBriefField,
  PlanningBriefForm,
} from "../../types/planning-brief-form";
import { formatCurrency } from "../orchestration-dashboard/helpers";

interface PlanningBriefFormViewProperties {
  readonly form: PlanningBriefForm;
}

export function PlanningBriefFormView({ form }: PlanningBriefFormViewProperties) {
  if (form.sections.length === 0) {
    return (
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">
          Planning brief form
        </h2>
        <p className="text-sm text-muted-foreground">
          No planning fields were extracted from this brief.
        </p>
      </Card>
    );
  }

  return (
    <section className="space-y-4" aria-label="Planning brief form">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Planning brief form
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Brief-shaped planning fields for review before coordination handoff.
          </p>
        </div>
        <Badge variant="info">{form.phase}</Badge>
      </div>

      {form.sections.map((section) => (
        <Card className="p-5" key={section.key}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {section.title}
              </h3>
              {section.description ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {section.description}
                </p>
              ) : null}
            </div>
            <Badge variant="secondary">{section.fields.length}</Badge>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {section.fields.map((field) => (
              <BriefFormField field={field} key={field.key} />
            ))}
          </div>
        </Card>
      ))}
    </section>
  );
}

function BriefFormField({ field }: { readonly field: PlanningBriefField }) {
  const value = displayValue(field);
  const isLongField =
    field.fieldType === "LONG_TEXT" ||
    field.fieldType === "LIST" ||
    value.length > 100;

  return (
    <label className={isLongField ? "sm:col-span-2" : undefined}>
      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {field.label}
        {field.required ? <Badge variant="warning">Required</Badge> : null}
      </span>
      {isLongField ? (
        <Textarea
          className="mt-2 min-h-24 resize-y bg-muted/20"
          readOnly
          value={value}
        />
      ) : (
        <Input className="mt-2 bg-muted/20" readOnly value={value} />
      )}
      {field.sourceLabel ? (
        <span className="mt-2 block text-xs text-muted-foreground">
          Source: {field.sourceLabel}
        </span>
      ) : null}
    </label>
  );
}

function displayValue(field: PlanningBriefField) {
  if (field.fieldType !== "MONEY") {
    return field.value;
  }
  const numericValue = Number(field.value);
  return Number.isFinite(numericValue) && field.value.trim() !== ""
    ? formatCurrency(numericValue)
    : field.value;
}
