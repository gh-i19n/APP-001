import type {
  PlanningIssueAnswerControl,
  PlanningIssueAnswerValueType,
} from "@eventorch/api/contracts/corporate-planning";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import {
  asCalendarDate,
  calendarDateFromInstant,
  formatViewerCalendarDate,
} from "@eventorch/ui/lib/utils/date-time";

export interface ResolutionOption {
  readonly label: string;
  readonly value: unknown;
}

export interface ResolutionConstraints {
  readonly min?: number;
  readonly max?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
}

export interface ResolutionFieldSchema {
  readonly key: string;
  readonly label: string;
  readonly valueType: PlanningIssueAnswerValueType;
  readonly control: PlanningIssueAnswerControl | string;
  readonly required: boolean;
  readonly placeholder: string | null;
  readonly options: readonly ResolutionOption[];
  readonly constraints: ResolutionConstraints;
}

export interface ResolutionAnswerSchema {
  readonly version: number;
  readonly field: ResolutionFieldSchema;
}

export function parseResolutionSchema(
  answerSchemaJson?: string | null,
): ResolutionAnswerSchema | null {
  if (!answerSchemaJson) return null;
  try {
    const value = JSON.parse(answerSchemaJson) as Record<string, unknown>;
    const field = value.field as Record<string, unknown> | undefined;
    if (
      typeof value.version !== "number" ||
      !field ||
      typeof field.key !== "string" ||
      typeof field.label !== "string" ||
      typeof field.valueType !== "string" ||
      typeof field.control !== "string"
    ) {
      return null;
    }
    return {
      version: value.version,
      field: {
        key: field.key,
        label: field.label,
        valueType: field.valueType as PlanningIssueAnswerValueType,
        control: field.control,
        required: field.required === true,
        placeholder:
          typeof field.placeholder === "string" ? field.placeholder : null,
        options: Array.isArray(field.options)
          ? field.options.filter(isResolutionOption)
          : [],
        constraints: isRecord(field.constraints)
          ? (field.constraints as ResolutionConstraints)
          : {},
      },
    };
  } catch {
    return null;
  }
}

export function coerceResolutionValue(
  rawValue: unknown,
  valueType: PlanningIssueAnswerValueType,
): unknown {
  if (valueType === "BOOLEAN") {
    if (rawValue === true || rawValue === "true") return true;
    if (rawValue === false || rawValue === "false") return false;
    throw new Error("Select Yes or No.");
  }
  if (
    valueType === "NUMBER" ||
    valueType === "INTEGER" ||
    valueType === "MONEY"
  ) {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) throw new Error("Enter a valid number.");
    if (valueType === "INTEGER" && !Number.isInteger(value)) {
      throw new Error("Enter a whole number.");
    }
    return value;
  }
  if (valueType === "DATE") {
    const text = String(rawValue).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const normalized = asCalendarDate(text);
      if (normalized) return normalized;
      throw new Error("Enter a valid calendar date.");
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
      const normalized = calendarDateFromInstant(text);
      if (normalized) return normalized;
      throw new Error("Enter a date only, or use a timestamp with a timezone.");
    }
    throw new Error("Enter a date in YYYY-MM-DD format.");
  }
  return String(rawValue);
}

export function formatResolutionAnswerValue(
  value: unknown,
  field?: ResolutionFieldSchema | null,
  currency?: string | null,
): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (Array.isArray(value)) {
    const text = value
      .map((entry) => formatResolutionAnswerValue(entry, field, currency))
      .filter((entry): entry is string => Boolean(entry))
      .join(", ");
    return text || null;
  }
  if (field?.valueType === "DATE") {
    const text = String(value);
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (dateOnly) {
      return formatViewerCalendarDate(
        `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`,
        {
          month: "short",
          day: "numeric",
          year: "numeric",
        },
      );
    }
  }
  if (field?.valueType === "MONEY") {
    const amount = Number(value);
    if (Number.isFinite(amount)) {
      return formatCurrency(amount, currency ?? "USD");
    }
  }
  return String(value);
}

export function validateResolutionValue(
  rawValue: unknown,
  field: ResolutionFieldSchema,
): string | null {
  const empty =
    rawValue == null ||
    rawValue === "" ||
    (Array.isArray(rawValue) && rawValue.length === 0);
  if (field.required && empty) return "This field is required.";
  if (empty) return null;

  let value: unknown;
  try {
    value = coerceResolutionValue(rawValue, field.valueType);
  } catch (error) {
    return error instanceof Error ? error.message : "Enter a valid value.";
  }

  const minimum = field.constraints.min ?? field.constraints.minimum;
  const maximum = field.constraints.max ?? field.constraints.maximum;
  if (typeof value === "number") {
    if (minimum !== undefined && value < minimum) {
      return `Value must be at least ${minimum}.`;
    }
    if (maximum !== undefined && value > maximum) {
      return `Value must be at most ${maximum}.`;
    }
  }

  const text = typeof value === "string" ? value : null;
  if (text !== null) {
    if (
      field.constraints.minLength !== undefined &&
      text.length < field.constraints.minLength
    ) {
      return `Enter at least ${field.constraints.minLength} characters.`;
    }
    if (
      field.constraints.maxLength !== undefined &&
      text.length > field.constraints.maxLength
    ) {
      return `Enter no more than ${field.constraints.maxLength} characters.`;
    }
    if (field.constraints.pattern) {
      try {
        if (!new RegExp(field.constraints.pattern).test(text)) {
          return "Enter a value in the required format.";
        }
      } catch {
        return "This field has an invalid validation pattern.";
      }
    }
  }
  return null;
}

export function answerValue(
  answerJson: string | null | undefined,
  key: string,
): unknown {
  if (!answerJson) return "";
  try {
    const answer = JSON.parse(answerJson) as Record<string, unknown>;
    return answer[key] ?? "";
  } catch {
    return "";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isResolutionOption(value: unknown): value is ResolutionOption {
  return isRecord(value) && typeof value.label === "string" && "value" in value;
}
