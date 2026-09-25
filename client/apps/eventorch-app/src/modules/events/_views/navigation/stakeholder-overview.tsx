import { Card } from '@eventorch/ui/components/card'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { MainButton } from '@eventorch/ui/lib/button'
import { cn } from '@eventorch/ui/lib/utils'
import { EventActionGuard } from '../../components/event-permission-guard'

interface StakeholderOverviewProperties {
  readonly eventId?: string
  readonly client?: string | null
  readonly leadPlanner?: string | null
  readonly createdBy?: string | null
  readonly onEditLeadPlanner?: () => void
}

/** Shows event ownership and opens planner assignment from its card. */
export function StakeholderOverview({
  eventId,
  client,
  leadPlanner,
  createdBy,
  onEditLeadPlanner,
}: StakeholderOverviewProperties) {
  const stakeholders = [
    {
      key: 'client' as const,
      label: 'Organization',
      value: client ?? 'Not added',
      missing: !client,
    },
    {
      key: 'leadPlanner' as const,
      label: 'Lead planner',
      value: leadPlanner ?? 'Not assigned',
      missing: !leadPlanner,
    },
    {
      key: 'createdBy' as const,
      label: 'Created by',
      value: createdBy ?? 'Not available',
      missing: !createdBy,
    },
  ]
  return (
    <section aria-label='Event ownership'>
      <div className={cn('grid gap-x-8 gap-y-5 sm:grid-cols-3')}>
        {stakeholders.map((stakeholder) => (
          <div className={cn('min-w-0')} key={stakeholder.key}>
            {stakeholder.key === 'leadPlanner' && onEditLeadPlanner ? (
              <EventActionGuard
                action='EDIT_CONCEPT'
                eventId={eventId}
                fallback={
                  <StakeholderCard
                    label={stakeholder.label}
                    value={stakeholder.value}
                    missing={stakeholder.missing}
                  />
                }
                loadingFallback={
                  <StakeholderCard
                    label={stakeholder.label}
                    value={stakeholder.value}
                    missing={stakeholder.missing}
                  />
                }
              >
                <MainButton
                  ariaLabel={`${stakeholder.missing ? 'Assign' : 'Change'} lead planner. ${stakeholder.value}`}
                  className='group h-auto w-full cursor-pointer justify-start whitespace-normal rounded-lg p-0 text-left hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                  onClick={onEditLeadPlanner}
                  type='button'
                  variant='ghost'
                >
                  <StakeholderCard
                    label={stakeholder.label}
                    value={stakeholder.value}
                    missing={stakeholder.missing}
                    action={stakeholder.missing ? 'Assign' : 'Change'}
                  />
                </MainButton>
              </EventActionGuard>
            ) : (
              <StakeholderCard
                label={stakeholder.label}
                value={stakeholder.value}
                missing={stakeholder.missing}
              />
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function StakeholderCard({
  label,
  value,
  missing,
  action,
}: {
  readonly label: string
  readonly value: string
  readonly missing: boolean
  readonly action?: 'Assign' | 'Change'
}) {
  return (
    <Card
      className={cn(
        'min-w-0 w-full',
        action && 'transition-colors group-hover:bg-surface-hover',
      )}
    >
      <div className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2')}>
        <div className='min-w-0 flex-1'>
          <p className='text-sm text-foreground-muted'>{label}</p>
          <p className='mt-1 truncate text-sm font-medium text-foreground' title={value}>
            {value}
          </p>
        </div>
        {action ? (
          <span className='ml-auto inline-flex shrink-0 items-center gap-1 text-sm font-medium text-foreground'>
            {action}
            <Icon name={missing ? 'Add' : 'Edit'} size={14} />
          </span>
        ) : null}
      </div>
    </Card>
  )
}
