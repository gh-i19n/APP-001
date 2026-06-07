'use client';

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert';
import { Button } from '@eventorch/ui/components/button';
import { Checkbox } from '@eventorch/ui/components/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { Label } from '@eventorch/ui/components/label';
import { ScrollArea } from '@eventorch/ui/components/scroll-area';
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
  ConvertOpenItemToRiskInput,
  PlanningServiceNode,
} from '../../types/corporate-planning';
import type { ResolvableOpenItem } from './resolution-engine-types';

const PRIORITIES = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
] as const;

interface ConvertOpenItemToRiskModalProps {
  readonly item: ResolvableOpenItem | null;
  readonly open: boolean;
  readonly services: readonly PlanningServiceNode[];
  readonly saving: boolean;
  readonly error?: string | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (input: ConvertOpenItemToRiskInput) => void;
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

export function ConvertOpenItemToRiskModal({
  item,
  open,
  services,
  saving,
  error,
  onOpenChange,
  onSubmit,
}: ConvertOpenItemToRiskModalProps) {
  const [riskDescription, setRiskDescription] = useState('');
  const [likelihood, setLikelihood] = useState('MEDIUM');
  const [impact, setImpact] = useState('MEDIUM');
  const [mitigation, setMitigation] = useState('');
  const [linkedServiceIds, setLinkedServiceIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setRiskDescription(answerText(item));
    setLikelihood('MEDIUM');
    setImpact('MEDIUM');
    setMitigation('');
    setLinkedServiceIds([]);
  }, [item, open]);

  const canSubmit = riskDescription.trim().length > 0;

  const toggleService = (id: string) => {
    setLinkedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  };

  const submit = () => {
    if (!item || !canSubmit) return;
    onSubmit({
      sourceType: item.kind === 'issue' ? 'PLANNING_ISSUE' : 'MISSING_FIELD',
      sourceId: item.id,
      riskDescription: riskDescription.trim(),
      likelihood,
      impact,
      mitigation: mitigation.trim() || null,
      linkedServiceIds: linkedServiceIds.length > 0 ? linkedServiceIds : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden border-rule bg-paper p-0">
        <DialogHeader className="border-b border-rule bg-eo-card px-5 py-4">
          <DialogTitle className="text-sm font-semibold text-ink">
            Convert to risk
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-5 py-4">
          <div>
            <p className="m-0 text-xs font-medium text-ink">{item?.label}</p>
            <p className="m-0 mt-1 text-xs text-ink-4">
              Add the resolved answer as a risk to the plan&apos;s risk graph.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="risk-description">Risk description</Label>
            <Textarea
              id="risk-description"
              value={riskDescription}
              disabled={saving}
              onChange={(e) => setRiskDescription(e.target.value)}
              className="min-h-24 border-rule-2 bg-eo-card"
              placeholder="Describe the risk…"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="risk-likelihood">Likelihood</Label>
              <Select
                value={likelihood}
                onValueChange={setLikelihood}
                disabled={saving}
              >
                <SelectTrigger
                  id="risk-likelihood"
                  className="w-full border-rule-2 bg-eo-card"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="risk-impact">Impact</Label>
              <Select
                value={impact}
                onValueChange={setImpact}
                disabled={saving}
              >
                <SelectTrigger
                  id="risk-impact"
                  className="w-full border-rule-2 bg-eo-card"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="risk-mitigation">
              Mitigation{' '}
              <span className="font-normal text-ink-4">(optional)</span>
            </Label>
            <Textarea
              id="risk-mitigation"
              value={mitigation}
              disabled={saving}
              onChange={(e) => setMitigation(e.target.value)}
              className="min-h-16 border-rule-2 bg-eo-card"
              placeholder="Describe how this risk can be mitigated…"
            />
          </div>

          {services.length > 0 ? (
            <div className="flex flex-col gap-2">
              <Label>
                Linked services{' '}
                <span className="font-normal text-ink-4">(optional)</span>
              </Label>
              <ScrollArea className="h-28 rounded-md border border-rule-2 bg-eo-card px-3 py-2">
                <div className="flex flex-col gap-2">
                  {services.map((s) => (
                    <div key={s.id} className="flex items-center gap-2">
                      <Checkbox
                        id={`risk-service-${s.id}`}
                        checked={linkedServiceIds.includes(s.id)}
                        onCheckedChange={() => toggleService(s.id)}
                        disabled={saving}
                      />
                      <label
                        htmlFor={`risk-service-${s.id}`}
                        className="cursor-pointer text-xs text-ink"
                      >
                        {s.label}
                      </label>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          ) : null}

          <Alert className="border-info-100 bg-info-tint text-info">
            <AlertTitle>This closes the open item</AlertTitle>
            <AlertDescription className="text-info">
              After conversion, this item will appear as a risk in the plan&apos;s
              risk graph. To edit or remove it later, open the Risk Register.
            </AlertDescription>
          </Alert>

          {error ? (
            <Alert
              variant="destructive"
              className="border-danger-100 bg-danger-50 text-danger"
            >
              <AlertTitle>Unable to add risk</AlertTitle>
              <AlertDescription className="text-danger">{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="primaryOutline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!canSubmit || saving}
              onClick={submit}
            >
              {saving ? 'Converting...' : 'Convert'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
