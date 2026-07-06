import { Progress } from '@eventorch/ui/components/progress';
import type { EventStatus } from '../types/orchestration';

const lifecycleStages = [
  ['PLANNING', 'Planning', 'Blueprint under planner control'],
  ['COORDINATION', 'Coordination', 'Provider alignment and readiness'],
  ['EXECUTION', 'Execution', 'Live runtime operations'],
] as const;

export function LifecycleRail({
  activeStatus,
  planningProgress,
}: {
  readonly activeStatus: EventStatus;
  readonly planningProgress?: {
    readonly score: number;
    readonly status: string;
  };
}) {
  return (
    <section
      aria-label="Event lifecycle"
      className="grid border-b sm:grid-cols-3"
    >
      {lifecycleStages.map(([status, label, detail], index) => {
        const active = status === activeStatus;
        const showPlanningProgress = status === 'PLANNING' && planningProgress;

        return (
          <div
            className="flex min-w-0 items-center gap-3 border-border px-4 py-3 sm:border-r sm:px-6 lg:px-8"
            key={label}
          >
            <span
              className={[
                'grid size-8 place-items-center rounded-full border text-sm font-semibold',
                active
                  ? 'border-default bg-default text-default-foreground'
                  : 'border-border bg-card text-muted-foreground',
              ].join(' ')}
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">{label}</p>
                {showPlanningProgress ? (
                  <span className="text-sm font-semibold text-foreground">
                    {planningProgress.score}%
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                {showPlanningProgress
                  ? planningProgress.status.replaceAll('_', ' ')
                  : detail}
              </p>
              {showPlanningProgress ? (
                <Progress className="mt-2 h-1.5" value={planningProgress.score} />
              ) : null}
            </div>
          </div>
        );
      })}
    </section>
  );
}
