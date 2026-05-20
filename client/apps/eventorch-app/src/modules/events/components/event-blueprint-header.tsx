import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Progress } from '@eventorch/ui/components/progress';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { formatCurrency } from '../_views/orchestration-dashboard/helpers';
import type { EventBlueprint } from '../types/orchestration';
import type { ReactElement } from 'react';

interface EventBlueprintHeaderProperties {
  readonly blueprint: EventBlueprint;
  readonly canLockBlueprint?: boolean;
  readonly isLockingBlueprint?: boolean;
  readonly onLockBlueprint?: () => void;
  readonly readiness: number;
}

export function EventBlueprintHeader({
  blueprint,
  canLockBlueprint = false,
  isLockingBlueprint = false,
  onLockBlueprint,
  readiness,
}: EventBlueprintHeaderProperties) {
  const fallbackFields = new Set(blueprint.fallbackFields);
  const showCategory = !fallbackFields.has('category');
  const showDateRange = !fallbackFields.has('dateRange');
  const showVenue = !fallbackFields.has('venue');
  const showAttendance = !fallbackFields.has('expectedAttendance');
  const showBudget = !fallbackFields.has('budget');

  return (
    <section className="mb-5">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {blueprint.id}
            {showCategory ? (
              <>
                {' / '}
                <span className="font-mono uppercase">{blueprint.category}</span>
              </>
            ) : null}
          </p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight text-foreground">
            {blueprint.name}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {showDateRange ? (
              <Meta
                icon={<Icon name="Clock" size={16} />}
                text={blueprint.dateRange}
              />
            ) : null}
            {showVenue ? (
              <Meta
                icon={<Icon name="Building2" size={16} />}
                text={blueprint.venue}
              />
            ) : null}
            {showAttendance ? (
              <Meta
                icon={<Icon name="People" size={16} />}
                text={`${blueprint.expectedAttendance} attendees`}
              />
            ) : null}
            {showBudget ? (
              <Meta
                icon={<Icon name="Diagram" size={16} />}
                text={
                  fallbackFields.has('plannedSpend')
                    ? `${formatCurrency(blueprint.budget)} budget`
                    : `${formatCurrency(blueprint.budget)} budget / ${formatCurrency(
                        blueprint.plannedSpend
                      )} planned`
                }
              />
            ) : null}
          </div>
        </div>
        <BlueprintActions
          canLockBlueprint={canLockBlueprint}
          isLockingBlueprint={isLockingBlueprint}
          onLockBlueprint={onLockBlueprint}
        />
      </div>
      <OperationalReadiness readiness={readiness} />
    </section>
  );
}

function BlueprintActions({
  canLockBlueprint,
  isLockingBlueprint,
  onLockBlueprint,
}: {
  readonly canLockBlueprint: boolean;
  readonly isLockingBlueprint: boolean;
  readonly onLockBlueprint?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row xl:items-center">
      <Button type="button" variant="outline">
        <Icon name="Download" size={16} />
        Export
      </Button>
      <Button type="button" variant="outline">
        <Icon name="Plus" size={16} />
        Add service
      </Button>
      <Button
        disabled={!canLockBlueprint || isLockingBlueprint}
        onClick={onLockBlueprint}
        type="button"
        variant="primary"
      >
        <Icon name="CheckCircle2" size={16} />
        {isLockingBlueprint ? 'Locking' : 'Lock blueprint'}
      </Button>
    </div>
  );
}

function OperationalReadiness({ readiness }: { readonly readiness: number }) {
  return (
    <div className="mt-5 rounded-lg border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">Operational readiness</p>
          <p className="text-sm text-muted-foreground">
            The planner stays in the loop while service dependencies move toward
            execution.
          </p>
        </div>
        <Badge variant={readiness >= 70 ? 'success' : 'warning'}>
          {readiness}% ready
        </Badge>
      </div>
      <Progress className="mt-3 h-2" value={readiness} />
    </div>
  );
}

function Meta({
  icon,
  text,
}: {
  readonly icon: ReactElement;
  readonly text: string;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {icon}
      <span>{text}</span>
    </span>
  );
}
