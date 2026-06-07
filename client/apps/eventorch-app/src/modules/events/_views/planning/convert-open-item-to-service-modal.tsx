'use client';

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert';
import { Button } from '@eventorch/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { Input } from '@eventorch/ui/components/input';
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
  ConvertOpenItemToServiceInput,
  PlanningServiceNode,
  PlanningWorkstreamNode,
} from '../../types/corporate-planning';
import type { ResolvableOpenItem } from './resolution-engine-types';

interface ConvertOpenItemToServiceModalProps {
  readonly item: ResolvableOpenItem | null;
  readonly open: boolean;
  readonly workstreams: readonly PlanningWorkstreamNode[];
  readonly services: readonly PlanningServiceNode[];
  readonly saving: boolean;
  readonly error?: string | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (input: ConvertOpenItemToServiceInput) => void;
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

function suggestedServiceName(item: ResolvableOpenItem | null): string {
  if (!item) return '';
  return item.label
    .replace(/^(what|which|who|when|where|why|how|is|are|do|does|will)\s+/i, '')
    .replace(/[?!.]+$/, '')
    .trim();
}

export function ConvertOpenItemToServiceModal({
  item,
  open,
  workstreams,
  services,
  saving,
  error,
  onOpenChange,
  onSubmit,
}: ConvertOpenItemToServiceModalProps) {
  const [mode, setMode] = useState<'EXISTING_SERVICE' | 'NEW_SERVICE'>(
    services.length > 0 ? 'EXISTING_SERVICE' : 'NEW_SERVICE',
  );
  const [targetServiceId, setTargetServiceId] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [workstreamId, setWorkstreamId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [description, setDescription] = useState('');
  const [requirementText, setRequirementText] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(services.length > 0 ? 'EXISTING_SERVICE' : 'NEW_SERVICE');
    setTargetServiceId(services[0]?.id ?? '');
    setServiceName(suggestedServiceName(item));
    setWorkstreamId(workstreams[0]?.code ?? workstreams[0]?.id ?? '');
    setPriority('MEDIUM');
    setDescription(item?.reason ?? '');
    setRequirementText(answerText(item));
  }, [item, open, services, workstreams]);

  const canSubmit =
    requirementText.trim().length > 0 &&
    (mode === 'EXISTING_SERVICE'
      ? targetServiceId.length > 0
      : serviceName.trim().length > 0);
  const targetServiceName =
    services.find((service) => service.id === targetServiceId)?.label ??
    'the selected service';

  const submit = () => {
    if (!item || !canSubmit) return;
    onSubmit({
      sourceType: item.kind === 'issue' ? 'PLANNING_ISSUE' : 'MISSING_FIELD',
      sourceId: item.id,
      mode,
      targetServiceId: mode === 'EXISTING_SERVICE' ? targetServiceId : null,
      serviceName: mode === 'NEW_SERVICE' ? serviceName.trim() : null,
      workstreamId: mode === 'NEW_SERVICE' ? workstreamId || null : null,
      priority: mode === 'NEW_SERVICE' ? priority : null,
      category: mode === 'NEW_SERVICE' ? 'OTHER' : null,
      timing: mode === 'NEW_SERVICE' ? 'PRE_EVENT' : null,
      description: mode === 'NEW_SERVICE' ? description.trim() || null : null,
      ownerRole: null,
      requirementText: requirementText.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden border-rule bg-paper p-0">
        <DialogHeader className="border-b border-rule bg-eo-card px-5 py-4">
          <DialogTitle className="text-sm font-semibold text-ink">
            Convert to service requirement
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 px-5 py-4">
          <div>
            <p className="m-0 text-xs font-medium text-ink">{item?.label}</p>
            <p className="m-0 mt-1 text-xs text-ink-4">
              Add the resolved answer to an existing service or create a new service.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={mode === 'EXISTING_SERVICE' ? 'primary' : 'primaryOutline'}
              size="sm"
              disabled={services.length === 0 || saving}
              onClick={() => setMode('EXISTING_SERVICE')}
            >
              Existing service
            </Button>
            <Button
              type="button"
              variant={mode === 'NEW_SERVICE' ? 'primary' : 'primaryOutline'}
              size="sm"
              disabled={saving}
              onClick={() => setMode('NEW_SERVICE')}
            >
              New service
            </Button>
          </div>

          {mode === 'EXISTING_SERVICE' ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="conversion-target-service">Target service</Label>
              <Select
                value={targetServiceId}
                onValueChange={setTargetServiceId}
                disabled={saving}
              >
                <SelectTrigger
                  id="conversion-target-service"
                  className="w-full border-rule-2 bg-eo-card"
                >
                  <SelectValue placeholder="Select a service"/>
                </SelectTrigger>
                <SelectContent>
                  {services.map((service) => (
                    <SelectItem key={service.id} value={service.id}>
                      {service.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="conversion-service-name">Service name</Label>
                <Input
                  id="conversion-service-name"
                  value={serviceName}
                  disabled={saving}
                  onChange={(event) => setServiceName(event.target.value)}
                  className="border-rule-2 bg-eo-card"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex min-w-0 flex-col gap-2">
                  <Label htmlFor="conversion-workstream">Workstream</Label>
                  <Select
                    value={workstreamId}
                    onValueChange={setWorkstreamId}
                    disabled={saving}
                  >
                    <SelectTrigger
                      id="conversion-workstream"
                      className="w-full shadow-none! border-rule-2 bg-eo-card"
                    >
                      <SelectValue placeholder="Select workstream"/>
                    </SelectTrigger>
                    <SelectContent>
                      {workstreams.map((workstream) => (
                        <SelectItem
                          key={workstream.id}
                          value={workstream.code ?? workstream.id}
                        >
                          {workstream.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <Label htmlFor="conversion-priority">Priority</Label>
                  <Select value={priority} onValueChange={setPriority} disabled={saving}>
                    <SelectTrigger
                      id="conversion-priority"
                      className="w-full border-rule-2 bg-eo-card"
                    >
                      <SelectValue/>
                    </SelectTrigger>
                    <SelectContent>
                      {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value.charAt(0) + value.slice(1).toLowerCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="conversion-description">Description</Label>
                <Textarea
                  id="conversion-description"
                  value={description}
                  disabled={saving}
                  onChange={(event) => setDescription(event.target.value)}
                  className="border-rule-2 bg-eo-card"
                />
              </div>
            </>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="conversion-requirement">Requirement</Label>
            <Textarea
              id="conversion-requirement"
              value={requirementText}
              disabled={saving}
              onChange={(event) => setRequirementText(event.target.value)}
              className="min-h-24 border-rule-2 bg-eo-card"
            />
          </div>

          <Alert className="border-info-100 bg-info-tint text-info">
            <AlertTitle>This closes the open item</AlertTitle>
            <AlertDescription className="text-info">
              After conversion, this item will be marked as added to{' '}
              {mode === 'EXISTING_SERVICE' ? targetServiceName : 'the new service'}.
              To edit or remove the requirement later, open that service and edit its
              requirements.
            </AlertDescription>
          </Alert>

          {error ? (
            <Alert
              variant="destructive"
              className="border-danger-100 bg-danger-50 text-danger"
            >
              <AlertTitle>Unable to add requirement</AlertTitle>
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
