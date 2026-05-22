'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useContinuePlanAgentMutation } from '../hooks/use-plan-engine';
import type {
  ContinuePlanAgentResult,
  PlanAgentDraft,
  PlanAgentRecommendation,
} from '../services/plan-engine.service';
import {
  PlanAgentChatMessageItem,
  type AgentMessageDetails,
  type PlanAgentChatMessage,
} from './plan-agent-chat-message';

const starterPrompts = [
  'Product launch, Lagos, budget 8000000',
  'Conference, 300 guests, sponsors and AV',
  'Wedding budget check for 250 guests',
] as const;

const eventTypeLabels: Record<NonNullable<PlanAgentDraft['eventType']>, string> = {
  CONFERENCE: 'Conference',
  CORPORATE_EVENT: 'Corporate event',
  FESTIVAL: 'Festival',
  INTERNAL_OPS: 'Internal ops',
  OTHER: 'Other event',
  PRODUCT_LAUNCH: 'Product launch',
  TRAINING_BOOTCAMP: 'Training bootcamp',
  WEDDING: 'Wedding',
  WORKSHOP: 'Workshop',
};

const complexityLabels: Record<
  NonNullable<PlanAgentDraft['complexity']>,
  string
> = {
  COMPREHENSIVE: 'Comprehensive',
  SIMPLE: 'Simple',
  STANDARD: 'Standard',
};

function formatMoney(value: number | null): string {
  if (value === null) return 'Not set';
  return new Intl.NumberFormat('en-NG', {
    currency: 'NGN',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(value);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return 'Unable to continue the planning conversation.';
}

function uniquePrompts(prompts: readonly (string | null)[]): readonly string[] {
  return Array.from(
    new Set(
      prompts
        .map((promptItem) => promptItem?.trim())
        .filter((promptItem): promptItem is string => Boolean(promptItem)),
    ),
  );
}

function agentDetails(response: ContinuePlanAgentResult): AgentMessageDetails {
  return {
    budgetNotes: response.budgetNotes,
    plannerQuestions: uniquePrompts([
      response.nextQuestion,
      ...response.plannerQuestions,
    ]),
    recommendedServices: response.recommendedServices,
  };
}

function FieldBlock({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string | null;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-medium text-foreground">
        {value ?? 'Not set'}
      </p>
    </div>
  );
}

function ServiceCard({
  recommendation,
}: {
  readonly recommendation: PlanAgentRecommendation;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <p className="truncate text-sm font-semibold text-foreground">
          {recommendation.name}
        </p>
        <Badge
          className="shrink-0 px-2 py-1"
          variant={recommendation.required ? 'primary' : 'light'}
        >
          {recommendation.required ? 'Required' : 'Optional'}
        </Badge>
      </div>
      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
        {recommendation.reason}
      </p>
      <p className="mt-2 text-xs font-medium text-muted-foreground">
        {formatMoney(recommendation.estimatedBudget)}
      </p>
    </div>
  );
}

export function PlanAgentIntakeView() {
  const continueAgent = useContinuePlanAgentMutation();
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState<PlanAgentDraft | null>(null);
  const [result, setResult] = useState<ContinuePlanAgentResult | null>(null);
  const [messages, setMessages] = useState<readonly PlanAgentChatMessage[]>([
    {
      content:
        'Tell me what you want to plan. I will ask for the missing details before recommending a service plan.',
      id: 'agent-welcome',
      role: 'agent',
    },
  ]);
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const recommendedServices = result?.recommendedServices ?? [];
  const missingFields = result?.missingFields ?? [];
  const budgetNotes = result?.budgetNotes ?? [];
  const plannerQuestions = result ? agentDetails(result).plannerQuestions : [];

  const brief = useMemo(() => {
    if (!draft) {
      return {
        attendeeCount: null,
        budget: null,
        complexity: null,
        eventDate: null,
        eventType: null,
        location: null,
      };
    }

    return {
      attendeeCount: draft.attendeeCount,
      budget: draft.planningBudget,
      complexity: draft.complexity ? complexityLabels[draft.complexity] : null,
      eventDate: draft.eventDate,
      eventType: draft.eventType ? eventTypeLabels[draft.eventType] : null,
      location: draft.location,
    };
  }, [draft]);

  const canSubmit = prompt.trim().length >= 6 && !continueAgent.isPending;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, continueAgent.isPending]);

  const submitPrompt = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!canSubmit) return;

    const plannerMessage = prompt.trim();
    setPrompt('');
    setError(null);
    setMessages((current) => [
      ...current,
      {
        content: plannerMessage,
        id: `planner-${Date.now()}`,
        role: 'planner',
      },
    ]);

    try {
      const response = await continueAgent.mutateAsync({
        draft,
        message: plannerMessage,
      });
      setDraft(response.draft);
      setResult(response);
      setMessages((current) => [
        ...current,
        {
          content: response.reply,
          details: agentDetails(response),
          id: `agent-${Date.now()}`,
          role: 'agent',
        },
      ]);
    } catch (submissionError) {
      setError(getErrorMessage(submissionError));
    }
  };

  return (
    <main className="flex h-screen min-h-0 flex-col overflow-hidden bg-background text-foreground">
      <nav className="shrink-0 border-b border-border px-5 py-3 sm:px-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Icon className="text-primary" name="LucideSparkles" size={20} />
            <span className="text-sm font-semibold text-foreground">Eventorch</span>
            <Badge className="px-2 py-1" variant="primary">
              Plan engine
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="ghost">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm" variant="primary">
              <Link href="/register">Create account</Link>
            </Button>
          </div>
        </div>
      </nav>

      <div className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 gap-0 overflow-hidden px-0 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-6">
        <section className="flex min-h-0 flex-col border-r lg:pr-6">
          <header className="shrink-0 px-5 pt-6 sm:px-0">
            <h1 className="text-2xl font-semibold text-foreground">
              What event do you want to plan?
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Describe the event, audience, budget, and location. The agent builds a service-ready draft.
            </p>
          </header>

          <div className="flex min-h-0 flex-1 flex-col px-5 sm:px-0">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4 pt-4">
              {messages.map((message) => (
                <PlanAgentChatMessageItem
                  key={message.id}
                  message={message}
                />
              ))}

              {continueAgent.isPending ? (
                <div className="flex gap-3">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Icon name="LucideSparkles" size={14} />
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                    <span className="inline-block size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                    <span className="inline-block size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0.12s]" />
                    <span className="inline-block size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0.24s]" />
                  </div>
                </div>
              ) : null}

              <div ref={chatEndRef} />
            </div>

            <div className="shrink-0 border-t border-border bg-background pb-5 pt-3">
              <form onSubmit={submitPrompt}>
                <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm transition-colors focus-within:border-ring">
                  <textarea
                    aria-label="Describe the event you want to plan"
                    className="min-h-11 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    onChange={(event) => setPrompt(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        submitPrompt();
                      }
                    }}
                    placeholder="Describe the event you want to plan..."
                    rows={1}
                    value={prompt}
                  />
                  <Button
                    className="shrink-0"
                    disabled={!canSubmit}
                    size="icon"
                    type="submit"
                  >
                    <Icon
                      className={
                        continueAgent.isPending ? 'animate-spin' : undefined
                      }
                      name={
                        continueAgent.isPending ? 'RefreshCw' : 'LucideSparkles'
                      }
                      size={16}
                    />
                  </Button>
                </div>
              </form>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {starterPrompts.map((starterPrompt) => (
                  <button
                    className="rounded-full border border-border bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    key={starterPrompt}
                    onClick={() => setPrompt(starterPrompt)}
                    type="button"
                  >
                    {starterPrompt}
                  </button>
                ))}
              </div>

              {error ? (
                <p className="mt-3 rounded-md border border-danger/30 px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <aside className="hidden min-h-0 overflow-y-auto lg:block">
          <div className="border border-border border-l-0 border-t-0">
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Working brief
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-foreground">
                    Plan readiness
                  </h2>
                </div>
                <Badge
                  className="px-2 py-1"
                  variant={result?.readyForPlan ? 'success' : 'warning'}
                >
                  {result?.readyForPlan ? 'Ready' : 'Gathering'}
                </Badge>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <FieldBlock label="Type" value={brief.eventType} />
                <FieldBlock label="Location" value={brief.location} />
                <FieldBlock label="Guests" value={brief.attendeeCount?.toLocaleString() ?? null} />
                <FieldBlock label="Budget" value={formatMoney(brief.budget)} />
                <FieldBlock label="Date" value={brief.eventDate} />
                <FieldBlock label="Complexity" value={brief.complexity} />
              </div>

              {missingFields.length > 0 ? (
                <div className="mt-4 rounded-lg border border-warning/30 bg-warning/10 p-3">
                  <p className="text-xs font-semibold uppercase text-warning">
                    Missing details
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {missingFields.map((field) => (
                      <Badge
                        className="border-warning/30 px-2 py-1 text-warning"
                        key={field}
                        variant="outline"
                      >
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="border-t border-border p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Service draft
                  </p>
                  <h2 className="text-base font-semibold text-foreground">
                    Recommendations
                  </h2>
                </div>
                <Badge className="px-2 py-1" variant="light">
                  {recommendedServices.length}
                </Badge>
              </div>

              <div className="mt-3 grid max-h-72 gap-2 overflow-auto">
                {recommendedServices.length > 0 ? (
                  recommendedServices.map((recommendation) => (
                    <ServiceCard
                      key={recommendation.name}
                      recommendation={recommendation}
                    />
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Recommendations appear after the agent has enough planning context.
                  </p>
                )}
              </div>
            </div>

            {budgetNotes.length > 0 ? (
              <div className="border-t border-border p-5">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Budget notes
                </p>
                <div className="mt-3 grid gap-2">
                  {budgetNotes.map((note) => (
                    <p
                      className="border border-border px-3 py-2 text-sm text-muted-foreground"
                      key={note}
                    >
                      {note}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}

            {plannerQuestions.length > 0 ? (
              <div className="border-t border-border p-5">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Next questions
                </p>
                <div className="mt-3 grid gap-2">
                  {plannerQuestions.map((question) => (
                    <button
                      className="border border-border px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      key={question}
                      onClick={() => setPrompt(question)}
                      type="button"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </main>
  );
}
