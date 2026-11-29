"use client";

import { Icon } from "@eventorch/icons";
import { useId, type FormEvent } from "react";
import { cn } from "../lib/utils";
import { ActionButton } from "./action-button";
import { FormControl, FormControlLabel, TextAreaInput } from "./form-controls";

interface PromptComposerProperties {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly submitLabel: string;
  readonly pendingLabel?: string;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly error?: string | null;
  readonly isPending?: boolean;
  readonly isDisabled?: boolean;
  readonly onCancel?: () => void;
  readonly maxLength?: number;
  readonly minLength?: number;
  readonly compact?: boolean;
  readonly className?: string;
}

/** Multiline prompt entry with bounded input, accessible errors and intentional keyboard submission. */
export function PromptComposer({
  label,
  value,
  onChange,
  onSubmit,
  submitLabel,
  pendingLabel = "Working…",
  placeholder,
  hint,
  error,
  isPending = false,
  isDisabled = false,
  onCancel,
  maxLength = 4000,
  minLength = 1,
  compact = false,
  className,
}: PromptComposerProperties) {
  const id = useId();
  const unavailable =
    isDisabled ||
    isPending ||
    value.trim().length < minLength ||
    value.length > maxLength;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!unavailable) onSubmit();
  }
  return (
    <form
      onSubmit={submit}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl bg-surface p-4 ring-1 ring-border focus-within:ring-ring",
        className,
      )}
    >
      <FormControl error={error}>
        <FormControlLabel htmlFor={id} className="sr-only">
          {label}
        </FormControlLabel>
        <TextAreaInput
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              (event.metaKey || event.ctrlKey) &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              if (!unavailable) onSubmit();
            }
          }}
          className={cn(
            "resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0",
            compact ? "min-h-20" : "min-h-28",
          )}
          rows={compact ? 3 : 4}
          maxLength={maxLength}
          disabled={isDisabled || isPending}
          placeholder={placeholder}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        />
        {error ? (
          <span id={`${id}-error`} className="sr-only">
            {error}
          </span>
        ) : null}
      </FormControl>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p
          id={`${id}-hint`}
          className="m-0 max-w-sm text-xs text-foreground-muted"
        >
          {hint ?? "Ctrl / ⌘ + Enter to send"}
          <span className="ml-2 font-mono">
            {value.length.toLocaleString()}/{maxLength.toLocaleString()}
          </span>
        </p>
        <div className="flex items-center gap-2">
          {isPending && onCancel ? (
            <ActionButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
            >
              Cancel generation
            </ActionButton>
          ) : null}
          <ActionButton
            type="submit"
            size="sm"
            isDisabled={unavailable}
            isLoading={isPending}
            icon={<Icon name="ArrowRight" size={16} />}
            isRightIconVisible
          >
            {isPending ? pendingLabel : submitLabel}
          </ActionButton>
        </div>
      </div>
    </form>
  );
}
