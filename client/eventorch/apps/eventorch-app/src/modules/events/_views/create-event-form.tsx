'use client';

import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Input } from '@eventorch/ui/components/input';
import { Label } from '@eventorch/ui/components/label';
import { Textarea } from '@eventorch/ui/components/textarea';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useCreateEventMutation } from '../hooks/use-planner-event';
import { eventTypeOptions } from '../types/orchestration';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { EventType } from '../types/orchestration';

interface CreateEventFormState {
  name: string;
  eventType: EventType;
  startDate: string;
  endDate: string;
  venueName: string;
  timezone: string;
  description: string;
}

interface FieldError {
  name?: string;
  startDate?: string;
}

const initialForm: CreateEventFormState = {
  name: '',
  eventType: 'CORPORATE_EVENT',
  startDate: '',
  endDate: '',
  venueName: '',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  description: '',
};

export function CreateEventFormView() {
  const router = useRouter();
  const mutation = useCreateEventMutation();
  const [form, setForm] = useState<CreateEventFormState>(initialForm);
  const [errors, setErrors] = useState<FieldError>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const updateField = (field: keyof CreateEventFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FieldError]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validate = (): boolean => {
    const newErrors: FieldError = {};
    if (!form.name.trim()) newErrors.name = 'Event name is required.';
    if (!form.startDate) newErrors.startDate = 'Start date is required.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    mutation.mutate(
      {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        eventType: form.eventType,
        startDate: form.startDate,
        endDate: form.endDate || undefined,
        venueName: form.venueName.trim() || undefined,
        timezone: form.timezone || undefined,
      },
      {
        onError: (err) => setSubmitError(err instanceof Error ? err.message : 'Failed to create event.'),
        onSuccess: (data) => {
          router.push(`/events/${data.id}/planning`);
        },
      }
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link className="hover:text-foreground" href="/events">
          Events
        </Link>
        <Icon name="ChevronRight" size={14} />
        <span className="text-foreground">New event</span>
      </nav>

      <div>
        <h1 className="text-2xl font-semibold text-foreground">Create event</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a new event blueprint. You will be taken to the planning workspace after creation.
        </p>
      </div>

      {submitError ? (
        <div className="flex items-center gap-2 rounded-lg border border-danger-100 bg-danger-50 px-4 py-2 text-sm text-danger">
          <Icon name="AlertTriangle" size={16} />
          {submitError}
        </div>
      ) : null}

      <Card className="rounded-lg border py-0 shadow-sm">
        <CardContent className="p-6">
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="event-name">
                Event name <span className="text-danger">*</span>
              </Label>
              <Input
                aria-invalid={Boolean(errors.name)}
                id="event-name"
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. QBR Q3 Austin, Leadership Offsite 2026"
                required
                value={form.name}
              />
              {errors.name ? (
                <p className="text-xs text-danger">{errors.name}</p>
              ) : null}
            </div>

            {/* Event type */}
            <div className="space-y-2">
              <Label htmlFor="event-type">Event type</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                id="event-type"
                onChange={(e) => updateField('eventType', e.target.value as EventType)}
                value={form.eventType}
              >
                {eventTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="event-start">
                  Start date <span className="text-danger">*</span>
                </Label>
                <Input
                  aria-invalid={Boolean(errors.startDate)}
                  id="event-start"
                  onChange={(e) => updateField('startDate', e.target.value)}
                  type="date"
                  value={form.startDate}
                />
                {errors.startDate ? (
                  <p className="text-xs text-danger">{errors.startDate}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-end">End date</Label>
                <Input
                  id="event-end"
                  onChange={(e) => updateField('endDate', e.target.value)}
                  type="date"
                  value={form.endDate}
                />
              </div>
            </div>

            {/* Venue */}
            <div className="space-y-2">
              <Label htmlFor="event-venue">Venue name</Label>
              <Input
                id="event-venue"
                onChange={(e) => updateField('venueName', e.target.value)}
                placeholder="e.g. Austin HQ Auditorium A"
                value={form.venueName}
              />
            </div>

            {/* Timezone */}
            <div className="space-y-2">
              <Label htmlFor="event-timezone">Timezone</Label>
              <Input
                id="event-timezone"
                onChange={(e) => updateField('timezone', e.target.value)}
                value={form.timezone}
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="event-description">Description</Label>
              <Textarea
                id="event-description"
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Brief description of the event"
                rows={3}
                value={form.description}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <Link href="/events">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button disabled={mutation.isPending} type="submit" variant="primary">
                <Icon name="Plus" size={16} />
                {mutation.isPending ? 'Creating…' : 'Create event'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
