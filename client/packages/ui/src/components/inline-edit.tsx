"use client";

import { cn } from "../lib/utils";
import { Icon } from "../lib/icons/icon";
import { useCallback, useRef, useState } from "react";
import { Input } from "./input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Button } from "./button";

type InlineEditBaseProperties = {
  readonly value: string;
  readonly onSave: (value: string) => Promise<unknown> | void;
  readonly className?: string;
  readonly placeholder?: string;
};

type InlineEditTextProperties = InlineEditBaseProperties & {
  readonly type?: "text";
  readonly options?: never;
};

type InlineEditTextareaProperties = InlineEditBaseProperties & {
  readonly type: "textarea";
  readonly options?: never;
};

type InlineEditSelectProperties = InlineEditBaseProperties & {
  readonly type: "select";
  readonly options: readonly {
    readonly value: string;
    readonly label: string;
  }[];
};

type InlineEditProperties =
  | InlineEditTextProperties
  | InlineEditTextareaProperties
  | InlineEditSelectProperties;

export function InlineEdit({
  value,
  onSave,
  className,
  placeholder,
  type = "text",
  options,
}: InlineEditProperties) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = useCallback(async () => {
    if (draft !== value) {
      setSaving(true);
      try {
        await onSave(draft);
      } catch {
        setDraft(value);
      } finally {
        setSaving(false);
      }
    }
    setEditing(false);
  }, [draft, onSave, value]);

  const cancel = useCallback(() => {
    setDraft(value);
    setEditing(false);
  }, [value]);

  if (!editing) {
    const isTextarea = type === "textarea";
    return (
      <button
        className={cn(
          isTextarea
            ? "group w-full min-h-6 cursor-pointer rounded px-1 text-left text-sm leading-relaxed transition-colors hover:bg-muted/50"
            : "group inline-flex cursor-pointer items-center gap-1 rounded px-1 -mx-1 transition-colors hover:bg-muted/50",
          saving && "pointer-events-none opacity-50",
          className,
        )}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        type="button"
      >
        <span className={cn(isTextarea ? "" : "truncate")}>
          {value || (
            <span className="italic text-muted-foreground">
              {placeholder ?? "Click to edit"}
            </span>
          )}
        </span>
        {saving ? (
          <Icon
            className="shrink-0 animate-spin text-muted-foreground"
            name="Loader2"
            size={12}
          />
        ) : (
          <Icon
            className="shrink-0 opacity-0 text-muted-foreground group-hover:opacity-100"
            name="Pencil"
            size={12}
          />
        )}
      </button>
    );
  }

  if (type === "select" && options) {
    return (
      <div className="flex items-center gap-1">
        <Select
          onValueChange={(next) => {
            setDraft(next);
            onSave(next);
            setEditing(false);
          }}
          value={draft}
        >
          <SelectTrigger className={cn("h-8 text-sm", className)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          className="size-6 shrink-0"
          onClick={cancel}
          size="icon"
          variant="ghost"
        >
          <Icon name="CloseCircle" size={14} />
        </Button>
      </div>
    );
  }

  if (type === "textarea") {
    return (
      <div className="space-y-1">
        <textarea
          className={cn(
            "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-ring",
            className,
          )}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancel();
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) commit();
          }}
          placeholder={placeholder}
          ref={inputRef as never}
          rows={3}
          value={draft}
        />
        <div className="flex items-center gap-2">
          <Button onClick={commit} size="sm" variant="default">
            Save
          </Button>
          <Button onClick={cancel} size="sm" variant="ghost">
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Input
      className={cn("h-8 text-sm", className)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
        if (e.key === "Enter") commit();
      }}
      placeholder={placeholder}
      ref={inputRef}
      value={draft}
    />
  );
}
