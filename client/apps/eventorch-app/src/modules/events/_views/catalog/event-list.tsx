'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Input } from '@eventorch/ui/components/input'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { UserMenu } from '@eventorch/ui/lib/user-menu'
import { cn, formatDateRange } from '@eventorch/ui/lib/utils'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useLogout } from '@/modules/auth'
import { OrgSwitcher } from '@/modules/auth/components/org-switcher'
import { useSession } from '@/lib/session'
import { DeleteEventDialog } from '../../components/delete-event-dialog'
import { useEventList } from '../../hooks/use-planner-event'
import { getEventLifecyclePath } from '../../lib/event-routing'
import {
  eventTypeOptions,
  type EventApiListItem,
} from '../../types/orchestration'
import { NotificationBell } from '../collaboration/notification-bell'
import {
  getEventLifecycleStatus,
  getEventStatusLabel,
  statusPill,
  type LifecycleStatus,
} from './event-list-columns'
import { NeedsAttentionWidget } from './needs-attention-widget'
import { OpenItemsWidget } from './open-items-widget'
import { UpcomingEvents } from './upcoming-events'
import { Card } from '@eventorch/ui/components/card'
import { Badge } from '@eventorch/ui/components/badge'

const PORTFOLIO_SIZE = 100
const PAGE_SIZE = 20

const stageOptions: { label: string; value: LifecycleStatus }[] = [
  { label: 'Concept', value: 'CONCEPT' },
  { label: 'Coordination', value: 'COORDINATION' },
  { label: 'Control', value: 'CONTROL' },
  { label: 'Culmination', value: 'CULMINATION' },
  { label: 'Closeout', value: 'CLOSEOUT' },
  { label: 'Cancelled', value: 'CANCELLED' },
]

/** Returns the planner-facing name used consistently across the portfolio. */
function displayName(name: string | null): string {
  return name && name !== 'Drafting event…' ? name : 'Untitled event'
}

/** Formats a count with a singular or plural label without hiding zero values. */
function countLabel(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : 's'}`
}

/** Summarises the portfolio without introducing a chart whose segments repeat the directory below. */
function PortfolioSummary({
  items,
}: {
  readonly items: readonly EventApiListItem[]
}) {
  const active = items.filter(
    (item) => getEventLifecycleStatus(item) !== 'CANCELLED',
  )
  const coordination = active.filter(
    (item) => getEventLifecycleStatus(item) === 'COORDINATION',
  )
  const concept = active.filter(
    (item) => getEventLifecycleStatus(item) === 'CONCEPT',
  )
  const nextDate = active
    .filter(
      (item) =>
        item.startDate &&
        new Date(item.startDate) >= new Date(new Date().toDateString()),
    )
    .sort((left, right) => left.startDate!.localeCompare(right.startDate!))[0]

  return (
    <section
      aria-label='Portfolio summary'
      className='grid gap-4 py-3 sm:grid-cols-2 lg:grid-cols-5'
    >
      <div className='eo-i2-card'>
        <div className='eo-i2-tile'>
          <Icon name='Briefcase' className='text-primary' />
        </div>
        <span className='eo-i2-label'>Events</span>
        <span className='eo-i2-value'>
          {/* {countLabel(active.length, 'event')} */}
          {active.length}
        </span>
      </div>
      <div className='eo-i2-card'>
        <div className='eo-i2-tile'>
          <Icon name='ClipboardText' className='text-primary' />
        </div>
        <span className='eo-i2-label'>Concept</span>
        <span className='eo-i2-value'>{concept.length}</span>
      </div>
      <div className='eo-i2-card'>
        <div className='eo-i2-tile'>
          <Icon name='ArrowRotateRight' className='text-warning' />
        </div>
        <span className='eo-i2-label'>Coordination</span>
        <span className='eo-i2-value'>{coordination.length}</span>
      </div>
      <div className='eo-i2-card eo-i2-card--dark col-span-2'>
        <div className='eo-i2-head'>
          <div className='eo-i2-tile'>
            <Icon
              variant='Bold'
              name='Calendar'
              className='eo-i2-icon'
              aria-hidden='true'
            />
          </div>
          <span className='eo-i2-label'>Current event</span>
          {nextDate && (
            <span className='eo-i2-date'>
              {formatDateRange(nextDate.startDate, null)}
            </span>
          )}
        </div>
        <span className='eo-i2-name'>
          {nextDate ? displayName(nextDate.name) : 'No date scheduled'}
        </span>
      </div>
    </section>
  )
}

/** Gives the directory a stable shape while event data is loading. */
function EventDirectorySkeleton() {
  return (
    <div
      aria-label='Loading events'
      className='divide-y divide-border rounded-xl bg-surface shadow-sm'
    >
      {[0, 1, 2].map((row) => (
        <div
          className='flex items-center justify-between gap-6 px-6 py-5'
          key={row}
        >
          <div className='flex-1 space-y-3'>
            <Skeleton className='h-5 w-2/5' />
            <Skeleton className='h-4 w-3/5' />
          </div>
          <Skeleton className='h-8 w-24' />
        </div>
      ))}
    </div>
  )
}

/** The organisation-level events workspace: orient, find an event, and act on portfolio signals. */
export function EventListView() {
  const { data: session } = useSession()
  const logout = useLogout()
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState<LifecycleStatus | null>(null)
  const [page, setPage] = useState(0)
  const {
    data: paginated,
    isLoading,
    isError,
    error,
    refetch,
  } = useEventList({ search: search || undefined, page, size: PAGE_SIZE })
  const { data: portfolio } = useEventList({ size: PORTFOLIO_SIZE })
  const allItems = paginated?.content ?? []
  const items = stageFilter
    ? allItems.filter((item) => getEventLifecycleStatus(item) === stageFilter)
    : allItems
  const portfolioItems = portfolio?.content ?? []
  const stageCounts = useMemo(() => {
    const counts: Record<LifecycleStatus, number> = {
      CONCEPT: 0,
      COORDINATION: 0,
      CONTROL: 0,
      CULMINATION: 0,
      CLOSEOUT: 0,
      CANCELLED: 0,
    }
    for (const item of portfolio?.content ?? []) {
      counts[getEventLifecycleStatus(item)] += 1
    }
    return counts
  }, [portfolio])
  const userName = session?.user?.employee?.fullName ?? 'Planner'

  return (
    <div className='flex min-h-dvh flex-col bg-background'>
      <header className='sticky top-0 z-50 flex h-16 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-sm sm:px-6'>
        <Link className='inline-flex items-center gap-2.5' href='/events'>
          <span className='grid size-7 place-items-center rounded-md bg-foreground font-serif text-lg italic text-background'>
            e
          </span>
          <span className='font-serif text-xl font-medium italic tracking-tight text-foreground'>
            Event
            <span className='font-normal not-italic text-primary'>orch</span>
          </span>
        </Link>
        <div className='flex items-center gap-3'>
          <OrgSwitcher />
          <NotificationBell eventId={undefined} />
          <UserMenu
            email={session?.user?.employee?.email}
            name={userName}
            onLogout={logout}
            showThemeToggle
            links={[
              {
                label: 'View profile',
                href: '/settings/profile',
                icon: 'Profile',
              },
              { label: 'Setting2', href: '/settings', icon: 'Setting2' },
            ]}
          />
        </div>
      </header>

      <main className='mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10'>
        <PageHeader
          display
          title='Events Overview'
          actions={
            <MainButton
              data-tour='create-event'
              href='/events/new'
              icon={<Icon name='Add' />}
              isLeftIconVisible
              variant='primary'
            >
              Create event
            </MainButton>
          }
        />

        <div className='mt-8'>
          <PortfolioSummary items={portfolioItems} />
        </div>
        <section className='mt-10'>
          <div className='mt-5 grid gap-6 lg:grid-cols-3'>
            <NeedsAttentionWidget items={portfolioItems} />
            <UpcomingEvents items={portfolioItems} />
            <OpenItemsWidget />
          </div>
        </section>
        <section className='mt-8'>
          <Card className='py-10'>
            <div className='flex flex-wrap justify-between items-center gap-3'>
              <h2 className='text-xl font-semibold tracking-tight text-foreground'>
                My Events
              </h2>
              <div className='flex flex-wrap justify-end-safe items-center gap-3'>
                <Select
                  onValueChange={(value) => {
                    setStageFilter(
                      value === 'ALL' ? null : (value as LifecycleStatus),
                    )
                    setPage(0)
                  }}
                  value={stageFilter ?? 'ALL'}
                >
                  <SelectTrigger
                    aria-label='Filter events by lifecycle stage'
                    className='min-h-11 w-full sm:min-h-9 sm:w-64'
                  >
                    <SelectValue placeholder='Filter by stage' />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='ALL'>
                      All stages ({portfolioItems.length})
                    </SelectItem>
                    {stageOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label} ({stageCounts[option.value]})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className='relative w-full sm:w-72'>
                  <Icon
                    className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted'
                    name='SearchNormal'
                    size={15}
                  />
                  <Input
                    aria-label='Search events'
                    className='h-11 pl-9 placeholder:font-light sm:h-9'
                    id='event-search'
                    name='search'
                    onChange={(event) => {
                      setSearch(event.target.value)
                      setPage(0)
                    }}
                    placeholder='Search by event name'
                    type='search'
                    value={search}
                  />
                </div>
              </div>
            </div>

            <div className='mt-4' data-tour='event-list'>
              {isLoading ? (
                <EventDirectorySkeleton />
              ) : isError ? (
                <InlineNotice
                  icon={<Icon name='Warning2' size={16} />}
                  title='Events could not be loaded'
                  tone='risk'
                >
                  <div className='mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted'>
                    <span>
                      {(error as Error)?.message ??
                        'Check your connection and try again.'}
                    </span>
                    <MainButton
                      onClick={() => void refetch()}
                      size='sm'
                      variant='outline'
                    >
                      Try again
                    </MainButton>
                  </div>
                </InlineNotice>
              ) : items.length === 0 ? (
                <EmptyState
                  className='min-h-80 bg-surface shadow-sm'
                  icon={
                    <Icon
                      name={
                        portfolioItems.length === 0
                          ? 'Calendar'
                          : 'SearchNormal'
                      }
                      variant='Outline'
                    />
                  }
                  title={
                    portfolioItems.length === 0
                      ? 'Create your first event'
                      : 'No events match this view'
                  }
                  description={
                    portfolioItems.length === 0
                      ? 'Start with a brief and Eventorch will guide the event from Concept through Closeout.'
                      : 'Try another lifecycle stage or clear the current search.'
                  }
                  actions={
                    portfolioItems.length === 0 ? (
                      <MainButton href='/events/new' variant='primary'>
                        Create event
                      </MainButton>
                    ) : (
                      <MainButton
                        onClick={() => {
                          setSearch('')
                          setStageFilter(null)
                          setPage(0)
                        }}
                        variant='outline'
                      >
                        Clear filters
                      </MainButton>
                    )
                  }
                />
              ) : (
                <div className='overflow-hidden rounded-lg'>
                  <table className='w-full border-collapse text-sm'>
                    <thead>
                      <tr>
                        <th className='sticky top-0 z-10 border-b border-border bg-surface-subtle px-4 py-4 text-left font-mono text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted'>
                          Event
                        </th>

                        <th className='sticky top-0 z-10 border-b border-border bg-surface-subtle px-4 py-4 text-left font-mono text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted'>
                          Services
                        </th>
                        <th className='sticky top-0 z-10 border-b border-border bg-surface-subtle px-4 py-4 text-left font-mono text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted'>
                          Stage
                        </th>
                        <th className='sticky top-0 z-10 border-b border-border bg-surface-subtle px-4 py-4 text-left font-mono text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted'>
                          Date
                        </th>
                        <th className='sticky top-0 z-10 border-b border-border bg-surface-subtle px-4 py-4 text-left font-mono text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted'>
                          <span className='sr-only'>Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => {
                        const status = getEventLifecycleStatus(item)
                        const isLast = index === items.length - 1
                        return (
                          <tr key={item.id} className='hover:bg-surface-subtle'>
                            <td
                              className={cn(
                                'px-4 py-4',
                                !isLast && 'border-b border-border',
                              )}
                            >
                              <Link
                                className='no-underline'
                                href={getEventLifecyclePath(
                                  item.id,
                                  item.status ?? 'PLANNING',
                                  item.slug,
                                )}
                              >
                                <span className='block font-medium text-primary'>
                                  {displayName(item.name)}
                                </span>
                                <span className='block text-xs text-muted/60'>
                                  {eventTypeOptions.find(
                                    (option) => option.value === item.eventType,
                                  )?.label ??
                                    item.eventType ??
                                    'Event'}
                                </span>
                              </Link>
                            </td>
                            <td
                              className={cn(
                                'px-4 py-4',
                                !isLast && 'border-b border-border',
                              )}
                            >
                              {item.totalServices > 0 ? (
                                <span className='text-xs text-foreground'>
                                  {item.completedServices} of{' '}
                                  {item.totalServices} services
                                </span>
                              ) : (
                                <span className='text-xs text-muted'>
                                  No services yet
                                </span>
                              )}
                            </td>
                            <td
                              className={cn(
                                'px-4 py-4',
                                !isLast && 'border-b border-border',
                              )}
                            >
                              <Badge
                                className={cn(
                                  'inline-flex h-6 items-center rounded-md px-2 text-xs font-light!',
                                  statusPill[status],
                                )}
                              >
                                {getEventStatusLabel(status)}
                              </Badge>
                            </td>
                            <td
                              className={cn(
                                'px-4 py-4',
                                !isLast && 'border-b border-border',
                              )}
                            >
                              {formatDateRange(item.startDate, item.endDate)}
                            </td>
                            <td
                              className={cn(
                                'px-4 py-4',
                                !isLast && 'border-b border-border',
                              )}
                            >
                              <DeleteEventDialog
                                eventId={item.id}
                                eventName={displayName(item.name)}
                                status={item.status ?? 'PLANNING'}
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {(paginated?.totalPages ?? 0) > 1 ? (
              <div className='mt-4 flex items-center justify-between'>
                <p className='m-0 text-xs text-foreground-muted'>
                  Page {page + 1} of {paginated?.totalPages}
                </p>
                <div className='flex gap-2'>
                  <MainButton
                    isDisabled={page === 0}
                    onClick={() =>
                      setPage((current) => Math.max(0, current - 1))
                    }
                    size='sm'
                    variant='outline'
                  >
                    Previous
                  </MainButton>
                  <MainButton
                    isDisabled={page + 1 >= (paginated?.totalPages ?? 0)}
                    onClick={() => setPage((current) => current + 1)}
                    size='sm'
                    variant='outline'
                  >
                    Next
                  </MainButton>
                </div>
              </div>
            ) : null}
          </Card>
        </section>
      </main>
    </div>
  )
}
