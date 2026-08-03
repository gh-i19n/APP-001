"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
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
  children,
}: EditorShellProps) {
  return (
    <div
      className="[&_input]:text-sm [&_input::placeholder]:text-sm [&_textarea]:text-sm [&_textarea::placeholder]:text-sm **:data-[slot=select-trigger]:text-sm [&_[data-slot=select-trigger][data-placeholder]]:text-sm"
      // data-section-editor-state={editing ? "editing" : "idle"}
    >
      {/* <div className="absolute right-0 top-0 flex items-center gap-1">
        {!editing ? (
          <MainButton
            ariaLabel={`Edit ${label}`}
            className="bg-paper-2 text-ink-4 hover:text-ink"
            onClick={onEdit}
            size="icon"
            title={`Edit ${label}`}
            type="button"
            variant="ghost"
          >
            <Icon name="Pencil" provider="lucide" size={14} />
          </MainButton>
        ) : (
          <>
            <MainButton
              ariaLabel={`Save ${label}`}
              className="bg-paper-2 text-accent hover:text-accent-ink"
              isDisabled={isPending}
              onClick={onSave}
              size="icon"
              title={`Save ${label}`}
              type="button"
              variant="ghost"
            >
              <Icon
                className={isPending ? "animate-spin" : undefined}
                name={isPending ? "Loader2" : "Check"}
                provider="lucide"
                size={14}
              />
            </MainButton>
            <MainButton
              ariaLabel={`Cancel editing ${label}`}
              className="bg-paper-2 text-ink-4 hover:text-ink"
              onClick={onCancel}
              size="icon"
              title={`Cancel editing ${label}`}
              type="button"
              variant="ghost"
            >
              <Icon name="X" provider="lucide" size={14} />
            </MainButton>
          </>
        )}
      </div> */}
      {children}
    </div>
  );
}
