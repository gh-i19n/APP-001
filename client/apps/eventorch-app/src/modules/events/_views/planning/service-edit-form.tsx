'use client';

import { Button } from '@eventorch/ui/components/button';
import { Input } from '@eventorch/ui/components/input';
import { Label } from '@eventorch/ui/components/label';
import { cn } from '@eventorch/ui/lib/utils';
import { useState } from 'react';

import type {
  ServiceRequirementStatus,
  ServiceTiming,
} from '../../types/corporate-planning';

/**
 * Priority is not exported as a named union from the planning types (the
 * `priority` field is typed as a plain string there), so the closed set the
 * editor offers is declared locally.
 */
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ServiceEditValues {
  readonly status: ServiceRequirementStatus;
  readonly priority: Priority;
  readonly timing: ServiceTiming;
  readonly workstreamId: string | null;
  readonly ownerRole: string;
}

export interface WorkstreamOption {
  readonly id: string;
  readonly label: string;
}

interface ServiceEditFormProps {
  readonly values: ServiceEditValues;
  readonly workstreams: readonly WorkstreamOption[];
  readonly saving: boolean;
  readonly onSave: (values: ServiceEditValues) => void;
  readonly onCancel: () => void;
}

const STATUS_OPTIONS: readonly ServiceRequirementStatus[] = [
  'IDENTIFIED',
  'REQUIRED',
  'OPTIONAL',
  'NOT_APPLICABLE',
  'SCOPED',
  'VALIDATED',
  'READY_FOR_COORDINATION',
  'CONFIRMED',
  'MISSING',
  'NEEDS_REVIEW',
];

const PRIORITY_OPTIONS: readonly Priority[] = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
];

const TIMING_OPTIONS: readonly ServiceTiming[] = [
  'PRE_EVENT',
  'HYBRID',
  'EVENT_DAY',
  'POST_EVENT',
];

const humanize = (value: string): string =>
  value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

// Mirrors the shared SelectTrigger styling so native selects share the design tokens.
const selectClassName = cn(
  'border-input flex h-9 w-full items-center justify-between rounded-md border bg-transparent',
  'px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow]',
  'focus-visible:border-ring focus:border-primary focus:ring-primary focus:ring-1',
  'disabled:cursor-not-allowed disabled:opacity-50',
);

export function ServiceEditForm({
  values,
  workstreams,
  saving,
  onSave,
  onCancel,
}: ServiceEditFormProps) {
  const [draft, setDraft] = useState<ServiceEditValues>(values);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(draft);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="service-edit-status">Status</Label>
        <select
          id="service-edit-status"
          aria-label="Status"
          className={selectClassName}
          value={draft.status}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              status: event.target.value as ServiceRequirementStatus,
            }))
          }
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {humanize(option)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="service-edit-priority">Priority</Label>
        <select
          id="service-edit-priority"
          aria-label="Priority"
          className={selectClassName}
          value={draft.priority}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              priority: event.target.value as Priority,
            }))
          }
        >
          {PRIORITY_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {humanize(option)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="service-edit-timing">Timing</Label>
        <select
          id="service-edit-timing"
          aria-label="Timing"
          className={selectClassName}
          value={draft.timing}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              timing: event.target.value as ServiceTiming,
            }))
          }
        >
          {TIMING_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {humanize(option)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="service-edit-workstream">Workstream</Label>
        <select
          id="service-edit-workstream"
          aria-label="Workstream"
          className={selectClassName}
          value={draft.workstreamId ?? ''}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              workstreamId: event.target.value === '' ? null : event.target.value,
            }))
          }
        >
          <option value="">Unassigned</option>
          {workstreams.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="service-edit-owner-role">Owner role</Label>
        <Input
          id="service-edit-owner-role"
          aria-label="Owner role"
          value={draft.ownerRole}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              ownerRole: event.target.value,
            }))
          }
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="primaryOutline"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
