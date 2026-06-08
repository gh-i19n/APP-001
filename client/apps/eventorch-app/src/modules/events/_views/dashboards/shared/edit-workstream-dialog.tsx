'use client';

import { useEffect, useState } from 'react';
import { Button } from '@eventorch/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { Input } from '@eventorch/ui/components/input';
import { Textarea } from '@eventorch/ui/components/textarea';

export interface WorkstreamEditValues {
  readonly name: string;
  readonly description: string;
  readonly ownerRole: string;
}

interface EditWorkstreamDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialValues: WorkstreamEditValues;
  readonly onSave: (values: WorkstreamEditValues) => void;
  readonly onRemove?: () => void;
  readonly saving?: boolean;
  readonly removing?: boolean;
}

export function EditWorkstreamDialog({
  open,
  onOpenChange,
  initialValues,
  onSave,
  onRemove,
  saving = false,
  removing = false,
}: EditWorkstreamDialogProps) {
  const [values, setValues] = useState<WorkstreamEditValues>(initialValues);

  useEffect(() => {
    if (open) setValues(initialValues);
  }, [open, initialValues]);

  function set(patch: Partial<WorkstreamEditValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  const canSave = values.name.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] bg-paper border-rule">
        <DialogHeader>
          <DialogTitle className="text-ink font-serif text-[22px] font-medium leading-tight">
            Edit workstream
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-[0.1em]" htmlFor="ws-name">
              Name
            </label>
            <Input
              id="ws-name"
              value={values.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Workstream name"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-[0.1em]" htmlFor="ws-owner">
              Owner role
            </label>
            <Input
              id="ws-owner"
              value={values.ownerRole}
              onChange={(e) => set({ ownerRole: e.target.value })}
              placeholder="e.g. Venue Manager"
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5"
            />
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-ink-4 uppercase tracking-[0.1em]" htmlFor="ws-description">
              Description
            </label>
            <Textarea
              id="ws-description"
              value={values.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="What this workstream covers…"
              rows={3}
              className="bg-eo-card border-rule text-ink placeholder:text-ink-5 resize-none"
            />
          </div>
        </div>

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div>
            {onRemove && (
              <Button
                type="button"
                variant="destructiveOutline"
                onClick={onRemove}
                disabled={saving || removing}
              >
                {removing ? 'Removing…' : 'Remove workstream'}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving || removing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => onSave(values)}
              disabled={!canSave || saving || removing}
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
