'use client';

import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { MainButton } from '@eventorch/ui/lib/button/index';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { Label } from '@eventorch/ui/components/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select';
import { Textarea } from '@eventorch/ui/components/textarea';
import { useEffect, useState } from 'react';
import type {
  ConvertOpenItemToConstraintInput,
  PlanningServiceNode,
} from '../../types/corporate-planning';
import type { ResolvableOpenItem } from './resolution-engine-types';

const CONSTRAINT_TYPES = [
  { value: 'BUDGET', label: 'Budget' },
  { value: 'REGULATORY', label: 'Regulatory' },
  { value: 'LOGISTICAL', label: 'Logistical' },
  { value: 'TIMING', label: 'Timing' },
  { value: 'CAPACITY', label: 'Capacity' },
  { value: 'CONTRACTUAL', label: 'Contractual' },
  { value: 'OTHER', label: 'Other' },
] as const;

const SEVERITIES = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
] as const;

interface ConvertOpenItemToConstraintModalProps {
  readonly item: ResolvableOpenItem | null;
  readonly open: boolean;
  readonly services: readonly PlanningServiceNode[];
  readonly saving: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (input: ConvertOpenItemToConstraintInput) => void;
}

function answerText(item: ResolvableOpenItem | null): string {
  if (!item?.answerJson) return '';
  try {
    const answer = JSON.parse(item.answerJson) as Record<string, unknown>;
    const value = answer.value;
    if (typeof value === 'string') return value;
    if (value !== undefined) return JSON.stringify(value);
    return JSON.stringify(answer);
  } catch {
    return item.answerJson;
  }
}

export function ConvertOpenItemToConstraintModal({
  item,
  open,
  services,
  saving,
  onOpenChange,
  onSubmit,
}: ConvertOpenItemToConstraintModalProps) {
  const [targetServiceId, setTargetServiceId] = useState('');
  const [constraintDescription, setConstraintDescription] = useState('');
  const [constraintType, setConstraintType] = useState('OTHER');
  const [constraintSeverity, setConstraintSeverity] = useState('MEDIUM');

  useEffect(() => {
    if (!open) return;
    setTargetServiceId(services[0]?.id ?? '');
    setConstraintDescription(answerText(item));
    setConstraintType('OTHER');
    setConstraintSeverity('MEDIUM');
  }, [item, open, services]);

  const canSubmit =
    targetServiceId.length > 0 && constraintDescription.trim().length > 0;

  const targetServiceName =
    services.find((s) => s.id === targetServiceId)?.label ?? 'the selected service';

  const submit = () => {
    if (!item || !canSubmit) return;
    onSubmit({
      sourceType: 'PLANNING_ISSUE',
      sourceId: item.id,
      targetServiceId,
      constraintDescription: constraintDescription.trim(),
      constraintType,
      constraintSeverity,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden border-border bg-surface p-0">
        <DialogHeader className="border-b border-border bg-surface px-5 py-4">
          <DialogTitle className="text-sm font-semibold text-foreground">
            Convert to constraint
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-5 py-4">
          <div>
            <p className="m-0 text-xs font-medium text-foreground">{item?.label}</p>
            <p className="m-0 mt-1 text-xs text-foreground-muted">
              Append the resolved answer as a constraint on an existing service.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="constraint-target-service">Target service</Label>
            <Select
              value={targetServiceId}
              onValueChange={setTargetServiceId}
              disabled={saving || services.length === 0}
            >
              <SelectTrigger
                id="constraint-target-service"
                className="w-full border-border-strong bg-surface"
              >
                <SelectValue placeholder="Select a service" />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {services.length === 0 ? (
              <p className="m-0 text-xs text-danger">
                No services in the plan. Add a service first.
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="constraint-type">Constraint type</Label>
              <Select
                value={constraintType}
                onValueChange={setConstraintType}
                disabled={saving}
              >
                <SelectTrigger
                  id="constraint-type"
                  className="w-full border-border-strong bg-surface"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONSTRAINT_TYPES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="constraint-severity">Severity</Label>
              <Select
                value={constraintSeverity}
                onValueChange={setConstraintSeverity}
                disabled={saving}
              >
                <SelectTrigger
                  id="constraint-severity"
                  className="w-full border-border-strong bg-surface"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITIES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="constraint-description">Constraint description</Label>
            <Textarea
              id="constraint-description"
              value={constraintDescription}
              disabled={saving}
              onChange={(e) => setConstraintDescription(e.target.value)}
              className="min-h-24 border-border-strong bg-surface"
              placeholder="Describe the constraint…"
            />
          </div>

          <Alert className="border-primary-subtle bg-primary-subtle text-primary">
            <AlertTitle>This closes the open item</AlertTitle>
            <AlertDescription className="text-primary">
              After conversion, this item will be marked as added as a constraint to{' '}
              {targetServiceId ? targetServiceName : 'the selected service'}.
              To edit or remove the constraint later, open that service and edit its
              constraints.
            </AlertDescription>
          </Alert>

          <div className="flex justify-end gap-2">
            <MainButton
              type="button"
              variant="primaryOutline"
              size="sm"
              isDisabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </MainButton>
            <MainButton
              type="button"
              variant="primary"
              size="sm"
              isDisabled={!canSubmit || saving}
              onClick={submit}
            >
              {saving ? 'Converting...' : 'Convert'}
            </MainButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
