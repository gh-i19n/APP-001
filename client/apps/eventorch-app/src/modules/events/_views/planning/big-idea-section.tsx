'use client';

import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import type { EventBigIdea } from '../../types/corporate-planning';
import {
  useBigIdea,
  useGenerateBigIdeaMutation,
  usePlanningDashboardSnapshotByEvent,
} from '../../hooks/use-corporate-plan';

function ApplicationGuideRow({
  label,
  text,
}: {
  readonly label: string;
  readonly text: string | null | undefined;
}) {
  if (!text) return null;
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-4 py-3.5 border-t border-rule first:border-t-0">
      <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-ink-4 pt-0.5">{label}</span>
      <span className="text-[14px] leading-[1.55] text-ink-2">{text}</span>
    </div>
  );
}

function BigIdeaCard({ bigIdea }: { readonly bigIdea: EventBigIdea }) {
  const [guideExpanded, setGuideExpanded] = useState(false);
  const guide = bigIdea.applicationGuide;

  return (
    <div className="mt-5 border border-rule rounded-xl overflow-hidden">
      <div className="px-6 pt-6 pb-5 bg-inverse-surface text-inverse-ink">
        <div className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-inverse-muted mb-3">
          Business Objective
        </div>
        <p className="text-[15px] leading-[1.6] text-inverse-muted m-0">
          {bigIdea.businessObjective}
        </p>

        <div className="mt-5 mb-1 text-[10.5px] font-medium tracking-[0.14em] uppercase text-inverse-muted">
          The Big Idea
        </div>
        <p className="font-serif text-[22px] leading-[1.35] text-inverse-ink m-0 text-balance">
          {bigIdea.bigIdea}
        </p>
      </div>

      <div className="px-6 py-5 bg-eo-card border-t border-rule">
        <div className="grid grid-cols-[auto_1fr] gap-8 items-start">
          <div>
            <div className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-ink-4 mb-1.5">
              Theme
            </div>
            <div className="font-serif text-[26px] font-medium tracking-[-0.01em] text-ink leading-tight">
              {bigIdea.theme}
            </div>
            <div className="text-[13px] text-accent mt-1 font-medium italic">
              {bigIdea.tagline}
            </div>
          </div>
          <div className="border-l border-rule pl-8">
            <div className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-ink-4 mb-1.5">
              Rationale
            </div>
            <p className="text-[13.5px] leading-[1.6] text-ink-2 m-0">
              {bigIdea.rationale}
            </p>
          </div>
        </div>
      </div>

      {guide && (
        <div className="border-t border-rule">
          <button
            type="button"
            onClick={() => setGuideExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-6 py-3.5 text-left hover:bg-paper-2 transition-colors"
          >
            <span className="text-[12px] font-medium tracking-[0.1em] uppercase text-ink-4">
              Application guide
            </span>
            <Icon
              name={guideExpanded ? 'ChevronUp' : 'ChevronRight'}
              size={14}
              className="text-ink-4"
            />
          </button>
          {guideExpanded && (
            <div className="px-6 pb-5">
              <ApplicationGuideRow label="Opening Keynote" text={guide.openingKeynote} />
              <ApplicationGuideRow label="Agenda Flow" text={guide.agenda} />
              <ApplicationGuideRow label="Workshops" text={guide.workshops} />
              <ApplicationGuideRow label="Networking" text={guide.networking} />
              <ApplicationGuideRow label="Awards" text={guide.awards} />
              <ApplicationGuideRow label="Visual Design" text={guide.visualDesign} />
              <ApplicationGuideRow label="Post-Event" text={guide.postEvent} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BigIdeaSection() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === 'string' ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;

  const bigIdeaQuery = useBigIdea(planId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const [error, setError] = useState<string | null>(null);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;

  function handleGenerate() {
    setError(null);
    generateMutation.mutate(undefined, {
      onError: () => setError('Failed to generate the Big Idea. Check AI configuration.'),
    });
  }

  if (isLoading) {
    return (
      <div className="h-10 flex items-center">
        <span className="text-[13px] text-ink-4">Loading…</span>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div className="mt-4 border border-rule rounded-xl px-6 py-8 text-center bg-eo-card">
        <div className="inline-flex items-center gap-2 text-ink-4 text-[13.5px]">
          <span className="inline-block w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          Crafting your Big Idea…
        </div>
        <p className="text-[12px] text-ink-5 mt-2 m-0">
          The strategy engine is analysing your brief. This takes 10–30 seconds.
        </p>
      </div>
    );
  }

  if (!bigIdea) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <div className="border border-rule rounded-xl px-6 py-7 bg-eo-card">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-accent-tint grid place-items-center mt-0.5">
              <Icon name="InfoCircle" size={16} className="text-accent" />
            </div>
            <div>
              <div className="font-medium text-[14px] text-ink mb-1">Generate the Big Idea</div>
              <p className="text-[13px] leading-[1.55] text-ink-3 m-0 max-w-[520px]">
                The Big Idea is the central strategic concept that unifies every element of the event —
                from the opening keynote to post-event follow-up. It is generated from your event brief.
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!planId}
              onClick={handleGenerate}
            >
              <Icon name="LucideSparkles" size={14} />
              Generate the Big Idea
            </Button>
          </div>
          {error ? (
            <p className="text-[12px] text-danger mt-3 m-0">{error}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <BigIdeaCard bigIdea={bigIdea} />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!planId || isGenerating}
          onClick={handleGenerate}
        >
          <Icon name="RefreshCw" size={13} />
          Regenerate
        </Button>
        {error ? (
          <p className="text-[12px] text-danger m-0">{error}</p>
        ) : null}
      </div>
    </div>
  );
}
