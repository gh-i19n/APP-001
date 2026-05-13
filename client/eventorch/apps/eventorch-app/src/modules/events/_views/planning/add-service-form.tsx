'use client';

import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Input } from '@eventorch/ui/components/input';
import { Label } from '@eventorch/ui/components/label';
import { Textarea } from '@eventorch/ui/components/textarea';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { timingLabels } from '../orchestration-dashboard/data';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ServiceTiming } from '../../types/orchestration';

interface ServiceFormState {
  readonly name: string;
  readonly timing: ServiceTiming;
  readonly provider: string;
  readonly budget: string;
  readonly scheduleStart: string;
  readonly scheduleEnd: string;
  readonly deliverables: string;
  readonly notes: string;
}

const initialFormState: ServiceFormState = {
  name: '',
  timing: 'PRE_EVENT',
  provider: '',
  budget: '',
  scheduleStart: '',
  scheduleEnd: '',
  deliverables: '',
  notes: '',
};

export function AddServiceFormView() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const [form, setForm] = useState<ServiceFormState>(initialFormState);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof ServiceFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Mock submission — backend service API not yet available
    setTimeout(() => {
      setIsSubmitting(false);
      router.push(`/events/${eventId}/planning/services`);
    }, 600);
  };

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => (
        <div className="flex min-w-0 flex-1">
          <EventContextSidebar
            blueprint={blueprint}
            eventId={eventId}
            isLocking={changeStatus.isPending}
            onLock={() => {}}
            reviewAllPassed={false}
          />
          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl space-y-5">
              {/* Breadcrumb */}
              <nav className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link className="hover:text-foreground" href={`/events/${eventId}/planning`}>
                  Planning
                </Link>
                <Icon name="ChevronRight" size={14} />
                <Link className="hover:text-foreground" href={`/events/${eventId}/planning/services`}>
                  Services
                </Link>
                <Icon name="ChevronRight" size={14} />
                <span className="text-foreground">New service</span>
              </nav>

              <div>
                <h1 className="text-2xl font-semibold text-foreground">Add service</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Define a new service for {blueprint.name}. Save as a draft — you can wire dependencies later.
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Backend service API is under development. This form saves to local state only.
              </div>

              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-6">
                  <form className="space-y-6" onSubmit={handleSubmit}>
                    {/* Name */}
                    <div className="space-y-2">
                      <Label htmlFor="service-name">Service name *</Label>
                      <Input
                        id="service-name"
                        onChange={(e) => updateField('name', e.target.value)}
                        placeholder="e.g. Catering, Sound system, Decoration"
                        required
                        value={form.name}
                      />
                    </div>

                    {/* Timing */}
                    <div className="space-y-2">
                      <Label htmlFor="service-timing">Timing class</Label>
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        id="service-timing"
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                          updateField('timing', e.target.value as ServiceTiming)
                        }
                        value={form.timing}
                      >
                        {(Object.entries(timingLabels) as readonly [ServiceTiming, string][]).map(
                          ([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                      <p className="text-xs text-muted-foreground">When does this service run relative to the event?</p>
                    </div>

                    {/* Provider */}
                    <div className="space-y-2">
                      <Label htmlFor="service-provider">Provider (placeholder)</Label>
                      <Input
                        id="service-provider"
                        onChange={(e) => updateField('provider', e.target.value)}
                        placeholder="Provider name or TBD"
                        value={form.provider}
                      />
                      <p className="text-xs text-muted-foreground">
                        Provider assignment will be formalized in Coordination. Enter a placeholder for now.
                      </p>
                    </div>

                    {/* Budget */}
                    <div className="space-y-2">
                      <Label htmlFor="service-budget">Budget (USD)</Label>
                      <Input
                        id="service-budget"
                        onChange={(e) => updateField('budget', e.target.value)}
                        placeholder="0"
                        type="number"
                        value={form.budget}
                      />
                    </div>

                    {/* Schedule */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="service-start">Schedule start</Label>
                        <Input
                          id="service-start"
                          onChange={(e) => updateField('scheduleStart', e.target.value)}
                          type="datetime-local"
                          value={form.scheduleStart}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="service-end">Schedule end</Label>
                        <Input
                          id="service-end"
                          onChange={(e) => updateField('scheduleEnd', e.target.value)}
                          type="datetime-local"
                          value={form.scheduleEnd}
                        />
                      </div>
                    </div>

                    {/* Deliverables */}
                    <div className="space-y-2">
                      <Label htmlFor="service-deliverables">Deliverables</Label>
                      <Textarea
                        id="service-deliverables"
                        onChange={(e) => updateField('deliverables', e.target.value)}
                        placeholder="One deliverable per line"
                        rows={4}
                        value={form.deliverables}
                      />
                    </div>

                    {/* Notes */}
                    <div className="space-y-2">
                      <Label htmlFor="service-notes">Notes</Label>
                      <Textarea
                        id="service-notes"
                        onChange={(e) => updateField('notes', e.target.value)}
                        placeholder="Any additional context..."
                        rows={3}
                        value={form.notes}
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-3">
                      <Button
                        onClick={() => router.push(`/events/${eventId}/planning/services`)}
                        type="button"
                        variant="outline"
                      >
                        Cancel
                      </Button>
                      <Button disabled={!form.name.trim() || isSubmitting} type="submit" variant="primary">
                        <Icon name="Plus" size={16} />
                        {isSubmitting ? 'Saving…' : 'Add service'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
