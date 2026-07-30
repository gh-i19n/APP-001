"use client";

import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";

export interface EditorShellProps {
  readonly label: string;
  readonly editing: boolean;
  readonly isPending: boolean;
  readonly onEdit: () => void;
  readonly onSave: () => void;
  readonly onCancel: () => void;
  readonly children: React.ReactNode;
}

export function EditorShell({
  label,
  editing,
  isPending,
  onEdit,
  onSave,
  onCancel,
  children,
}: EditorShellProps) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <span className="font-mono text-xs tracking-widest uppercase text-ink-4">
          {label}
        </span>
        {!editing ? (
          <MainButton
            className="ml-auto text-xs"
            onClick={onEdit}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Icon name="Edit" size={12} />
            Edit
          </MainButton>
        ) : (
          <>
            <MainButton
              className="ml-auto text-xs font-medium text-accent hover:text-accent-ink"
              isDisabled={isPending}
              onClick={onSave}
              size="sm"
              type="button"
              variant="ghost"
            >
              {isPending ? "Saving…" : "Save"}
            </MainButton>
            <MainButton
              className="text-xs"
              onClick={onCancel}
              size="sm"
              type="button"
              variant="ghost"
            >
              Cancel
            </MainButton>
          </>
        )}
      </div>
      {children}
    </div>
  );
}
