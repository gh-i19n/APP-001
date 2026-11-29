"use client";

import { useId } from "react";
import { cn } from "../lib/utils";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "../primitives/field";
import { Input } from "../primitives/input";
import { Textarea } from "../primitives/textarea";

type EntryFieldProps = {
  readonly label: string;
  readonly description?: string;
  readonly error?: string;
  readonly required?: boolean;
  readonly disabled?: boolean;
  readonly maxLength?: number;
} & (
  | {
      readonly kind: "file";
      readonly accept?: string;
      readonly onFileChange: (file: File | null) => void;
    }
  | {
      readonly kind?: "text" | "email" | "number" | "textarea";
      readonly value: string;
      readonly onChange: (value: string) => void;
      readonly min?: number;
      readonly step?: string;
    }
);
/** A controlled entry with one labelled control and associated help/error feedback. */
export function EntryField(props: EntryFieldProps) {
  const id = useId();
  const descriptionId = props.description ? `${id}-description` : undefined;
  const errorId = props.error ? `${id}-error` : undefined;
  const common = {
    id,
    required: props.required,
    disabled: props.disabled,
    "aria-invalid": Boolean(props.error),
    "aria-describedby":
      [descriptionId, errorId].filter(Boolean).join(" ") || undefined,
  };
  return (
    <Field data-invalid={Boolean(props.error)}>
      <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
      {props.kind === "file" ? (
        <Input
          {...common}
          accept={props.accept}
          onChange={(event) =>
            props.onFileChange(event.target.files?.[0] ?? null)
          }
          type="file"
        />
      ) : props.kind === "textarea" ? (
        <Textarea
          {...common}
          className={cn("min-h-28")}
          maxLength={props.maxLength}
          onChange={(event) => props.onChange(event.target.value)}
          value={props.value}
        />
      ) : (
        <Input
          {...common}
          maxLength={props.maxLength}
          min={props.min}
          onChange={(event) => props.onChange(event.target.value)}
          step={props.step}
          type={props.kind ?? "text"}
          value={props.value}
        />
      )}
      {props.description ? (
        <FieldDescription id={descriptionId}>
          {props.description}
        </FieldDescription>
      ) : null}
      {props.error ? <FieldError id={errorId}>{props.error}</FieldError> : null}
    </Field>
  );
}
