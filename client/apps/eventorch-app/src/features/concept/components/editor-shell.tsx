"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";

export interface EditorShellProps {
  readonly label: string;
  readonly editing: boolean;
  readonly isPending: boolean;
  readonly onEdit: () => void;
  readonly onSave: () => void;
  readonly onCancel: () => void;
  readonly showControls?: boolean;
  readonly inlineControls?: boolean;
  readonly error?: string | null;
  readonly children: React.ReactNode;
}

/**
 * Places a section's edit controls beside its heading while keeping the
 * editor form in the document flow directly below the section content.
 */
export function EditorShell({
  label,
  editing,
  isPending,
  onEdit,
  onSave,
  onCancel,
  showControls = false,
  inlineControls = false,
  error,
  children,
}: EditorShellProps) {
  return (
    <div className="[&_input]:text-sm [&_input::placeholder]:text-sm [&_textarea]:text-sm [&_textarea::placeholder]:text-sm **:data-[slot=select-trigger]:text-sm [&_[data-slot=select-trigger][data-placeholder]]:text-sm">
      {showControls ? (
        <div
          className={
            editing || inlineControls
              ? "mb-3 flex items-center justify-end gap-2"
              : "absolute -top-1 right-0 flex items-center gap-2"
          }
        >
          {!editing ? (
            <ActionButton
              ariaLabel={`Edit ${label}`}
              className="gap-1.5 text-foreground-muted hover:text-foreground"
              onClick={onEdit}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Icon name="Edit" size={13} />
              Edit
            </ActionButton>
          ) : (
            <>
              <ActionButton
                ariaLabel={`Save ${label}`}
                isDisabled={isPending}
                isLoading={isPending}
                onClick={onSave}
                size="sm"
                type="button"
                variant="primary"
              >
                Save
              </ActionButton>
              <ActionButton
                ariaLabel={`Cancel editing ${label}`}
                isDisabled={isPending}
                onClick={onCancel}
                size="sm"
                type="button"
                variant="ghost"
              >
                Cancel
              </ActionButton>
            </>
          )}
        </div>
      ) : null}
      {editing && error ? (
        <InlineNotice
          className="mb-3"
          title={`Could not save ${label}`}
          tone="warning"
        >
          {error}
        </InlineNotice>
      ) : null}
      {children}
    </div>
  );
}
