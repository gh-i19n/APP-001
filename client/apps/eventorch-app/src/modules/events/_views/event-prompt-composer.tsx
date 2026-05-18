'use client';

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert';
import { Button } from '@eventorch/ui/components/button';
import { Card } from '@eventorch/ui/components/card';
import { Textarea } from '@eventorch/ui/components/textarea';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGeneratePlanMutation } from '../hooks/use-plan-engine';
import { useCreateEventMutation } from '../hooks/use-planner-event';
import { parseEventPrompt } from '../lib/prompt-event-parser';

const starterPrompts = [
  'Plan a corporate leadership offsite for 120 attendees in Lagos on 2026-08-14',
  'Create a wedding for 250 guests at The Civic Centre on September 12, 2026',
  'Organize a product launch for 400 people in Abuja with full production support',
] as const;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return 'Unable to create the event from that prompt. Please add a little more detail and try again.';
}

export function EventPromptComposer() {
  const router = useRouter();
  const createEvent = useCreateEventMutation();
  const generatePlan = useGeneratePlanMutation();
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);

  const isWorking = createEvent.isPending || generatePlan.isPending;
  const canSubmit = prompt.trim().length >= 10 && !isWorking;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setCreatedEventId(null);

    try {
      const parsed = parseEventPrompt(prompt);
      const event = await createEvent.mutateAsync(parsed.event);
      setCreatedEventId(event.id);
      await generatePlan.mutateAsync({
        eventId: event.id,
        data: parsed.plan,
      });
      router.push(`/events/${event.id}/planning`);
    } catch (submissionError) {
      setError(getErrorMessage(submissionError));
    }
  };

  return (
    <Card className="border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">
            Event prompt
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-foreground">
            What event would you like to create?
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe the event, audience, date, venue, and scale. Eventorch will create the event and draft the first service plan.
          </p>
        </div>
        <Button disabled={!canSubmit} onClick={handleSubmit} type="button">
          <Icon name={isWorking ? 'RefreshCw' : 'LucideSparkles'} size={16} />
          {isWorking ? 'Creating plan' : 'Create event plan'}
        </Button>
      </div>

      <div className="mt-4">
        <Textarea
          aria-label="Describe the event you want to create"
          className="min-h-32 resize-y bg-background"
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Example: Plan a three-day fintech conference for 600 attendees in Lagos on 2026-10-08 with speakers, sponsors, registration, catering, AV, security, and post-event reporting."
          value={prompt}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {starterPrompts.map((starterPrompt) => (
          <button
            className="rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            key={starterPrompt}
            onClick={() => setPrompt(starterPrompt)}
            type="button"
          >
            {starterPrompt}
          </button>
        ))}
      </div>

      {createdEventId && error ? (
        <Alert className="mt-4" variant="destructive">
          <AlertTitle>Event created, plan generation failed</AlertTitle>
          <AlertDescription>
            {error}{' '}
            <a className="font-medium underline" href={`/events/${createdEventId}/planning`}>
              Open the event
            </a>
          </AlertDescription>
        </Alert>
      ) : null}

      {!createdEventId && error ? (
        <Alert className="mt-4" variant="destructive">
          <AlertTitle>Unable to create event plan</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </Card>
  );
}
