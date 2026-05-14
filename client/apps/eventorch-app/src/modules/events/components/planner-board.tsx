import { EventBlueprintHeader } from './event-blueprint-header';
import { ReadinessStrip } from './readiness-strip';
import { TimingColumn } from './timing-column';
import { calculateReadiness } from '../_views/orchestration-dashboard/helpers';
import { useChangeEventStatusMutation } from '../hooks/use-planner-event';
import type { EventBlueprint, ServiceTiming } from '../types/orchestration';

interface PlannerBoardProperties {
  readonly blueprint: EventBlueprint;
}

const timingColumns: readonly ServiceTiming[] = [
  'PRE_EVENT',
  'HYBRID',
  'EVENT_DAY',
  'POST_EVENT',
];

export function PlannerBoard({ blueprint }: PlannerBoardProperties) {
  const readiness = calculateReadiness(blueprint);
  const changeStatus = useChangeEventStatusMutation();
  const canLockBlueprint =
    blueprint.status === 'PLANNING' && !blueprint.fallbackFields.includes('id');

  return (
    <>
      <EventBlueprintHeader
        blueprint={blueprint}
        canLockBlueprint={canLockBlueprint}
        isLockingBlueprint={changeStatus.isPending}
        onLockBlueprint={() =>
          changeStatus.mutate({
            eventId: blueprint.id,
            newStatus: 'COORDINATION',
            reason: 'Planner locked the blueprint from the planning board.',
          })
        }
        readiness={readiness}
      />
      <ReadinessStrip blueprint={blueprint} />
      <section
        aria-label="Service timing groups"
        className="mt-5 grid gap-4 xl:grid-cols-4"
      >
        {timingColumns.map((timing) => (
          <TimingColumn
            key={timing}
            services={blueprint.services.filter(
              (service) => service.timing === timing
            )}
            timing={timing}
          />
        ))}
      </section>
    </>
  );
}
