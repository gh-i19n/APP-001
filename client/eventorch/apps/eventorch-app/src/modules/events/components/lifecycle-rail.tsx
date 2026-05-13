import type { EventStatus } from '../types/orchestration';

const lifecycleStages = [
  ['PLANNING', 'Planning', 'Blueprint under planner control'],
  ['COORDINATION', 'Coordination', 'Provider alignment and readiness'],
  ['EXECUTION', 'Execution', 'Live runtime operations'],
] as const;

export function LifecycleRail({
  activeStatus,
}: {
  readonly activeStatus: EventStatus;
}) {
  return (
    <section
      aria-label="Event lifecycle"
      className="grid border-b bg-card/60 sm:grid-cols-3"
    >
      {lifecycleStages.map(([status, label, detail], index) => {
        const active = status === activeStatus;

        return (
          <div
            className="flex items-center gap-3 border-border px-4 py-3 sm:border-r sm:px-6 lg:px-8"
            key={label}
          >
            <span
              className={[
                'grid size-7 place-items-center rounded-full border text-sm font-semibold',
                active
                  ? 'border-default bg-default text-default-foreground'
                  : 'border-border bg-background text-muted-foreground',
              ].join(' ')}
            >
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-semibold">{label}</p>
              <p className="text-xs text-muted-foreground">{detail}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
