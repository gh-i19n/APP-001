import { Avatar, AvatarFallback, AvatarImage } from '@eventorch/ui/components/avatar'
import { Card } from '@eventorch/ui/components/card'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn, formatInitials } from '@eventorch/ui/lib/utils'

interface StakeholderOverviewProperties {
  readonly client?: string | null
  readonly leadPlanner?: string | null
  readonly createdBy?: string | null
}

/**
 * Shows event ownership as quiet supporting metadata. People use avatar
 * fallbacks because the overview contract does not currently expose image URLs;
 * the client keeps an organisation icon so it remains distinct from people.
 */
export function StakeholderOverview({
  client,
  leadPlanner,
  createdBy,
}: StakeholderOverviewProperties) {
  const stakeholders = [
    {
      kind: 'client' as const,
      label: 'Organization',
      value: client ?? 'Not captured',
      missing: !client,
    },
    {
      kind: 'person' as const,
      label: 'Lead planner',
      value: leadPlanner ?? 'Not assigned',
      missing: !leadPlanner,
    },
    {
      kind: 'person' as const,
      label: 'Created by',
      value: createdBy ?? 'Not captured',
      missing: !createdBy,
    },
  ]
  const missingCount = stakeholders.filter(
    (stakeholder) => stakeholder.missing,
  ).length

  return (
    <section aria-label='Stakeholder ownership'>
      <dl className={cn('grid gap-x-8 gap-y-5 sm:grid-cols-3')}>
        {stakeholders.map((stakeholder) => (
          <Card className={cn(' min-w-0')} key={stakeholder.label}>
            <div className={cn('min-w-0 flex items-center gap-2')}>
              <Avatar aria-hidden='true' className={cn('size-9')}>
                <AvatarImage
                  src='https://github.com/shadcn.png'
                  alt='@shadcn'
                  className='grayscale'
                />
                <AvatarFallback
                  className={cn(
                    'border border-border bg-surface text-xs font-medium text-foreground-muted',
                  )}
                >
                  {stakeholder.missing
                    ? '—'
                    : formatInitials(stakeholder.value)}
                </AvatarFallback>
              </Avatar>
              <div className={cn('min-w-0')}>
                <dt className={cn('text-foreground-muted font-light text-xs')}>
                  {stakeholder.label}
                </dt>
                <dd
                  className={cn(
                    'mt-1 truncate text-sm text-foreground',
                    stakeholder.missing && 'text-foreground-muted/50',
                  )}
                >
                  <NumericText>{stakeholder.value}</NumericText>
                </dd>
              </div>
            </div>
          </Card>
        ))}
      </dl>

      <p
        className={cn(
          'm-0 mt-4 flex items-start gap-2 text-xs leading-relaxed',
          missingCount === 0 ? 'text-success' : 'text-warning',
        )}
      >
        <Icon
          className={cn('mt-0.5 shrink-0')}
          name={missingCount === 0 ? 'TickCircle' : 'Warning2'}
          size={14}
        />
        <span>
          {missingCount === 0
            ? 'All stakeholder roles are assigned.'
            : `${missingCount} ${missingCount === 1 ? 'role is' : 'roles are'} unassigned, assign an owner so responsibility is clear.`}
        </span>
      </p>
    </section>
  )
}
