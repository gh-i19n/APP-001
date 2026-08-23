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
import { cn, formatDateRange, formatDateTime } from '@eventorch/ui/lib/utils'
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
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@eventorch/ui/components/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@eventorch/ui/components/table'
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

  const metrics = [
    {
      label: 'Events',
      value: String(active.length),
      context: 'Active across the portfolio',
      icon: 'Briefcase',
    },
    {
      label: 'Concept',
      value: String(concept.length),
      context: 'In the concept stage',
      icon: 'ClipboardText',
    },
    {
      label: 'Coordination',
      value: String(coordination.length),
      context: 'In the coordination stage',
      icon: 'ArrowRotateRight',
    },
    {
      label: 'Next event',
      value: nextDate ? displayName(nextDate.name) : 'None scheduled',
      context: nextDate
        ? formatDateRange(nextDate.startDate, null)
        : 'Add a date to surface the next event',
      icon: 'Calendar',
    },
  ] as const

  return (
    <section aria-labelledby='portfolio-summary-title' className=''>
      <h2 id='portfolio-summary-title' className='sr-only'>
        Portfolio summary
      </h2>
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-5'>
        {metrics.map((metric) => (
          <Card
            key={metric.label}
            className={cn(
              'min-h-36 px-0',
              metric.label === 'Next event' && 'sm:col-span-2 lg:col-span-2',
            )}
          >
            <CardContent className='flex flex-1 flex-col justify-between gap-6'>
              <div className='flex items-center justify-between gap-4'>
                <h3 className='text-sm font-semibold text-foreground'>
                  {metric.label}
                </h3>
                <div className='bg-muted p-2 rounded-lg'>
                  <Icon
                    aria-hidden='true'
                    className='size-4 shrink-0 text-foreground-muted'
                    name={metric.icon}
                  />
                </div>
              </div>
              <div className='min-w-0'>
                <p
                  className='truncate text-2xl font-semibold tracking-tight text-foreground tabular-nums'
                  title={metric.value}
                >
                  {metric.value}
                </p>
                <p className='mt-1 text-xs text-foreground-muted'>
                  {metric.context}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}

/** Gives the directory a stable shape while event data is loading. */
function EventDirectorySkeleton() {
  return (
    <div
      aria-label='Loading events'
      className='divide-y divide-border rounded-xl bg-surface '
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

      <main className='mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10 space-y-10'>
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
        <div className=''>
          <PortfolioSummary items={portfolioItems} />
        </div>
        <section className=''>
          <div className='grid gap-6 lg:grid-cols-3'>
            <NeedsAttentionWidget items={portfolioItems} />
            <UpcomingEvents items={portfolioItems} />
            <OpenItemsWidget />
          </div>
        </section>
        <section className=''>
          <Card className='overflow-hidden'>
            <CardHeader className='flex flex-wrap items-center justify-between gap-3 py-4'>
              <CardTitle className='text-xl font-semibold tracking-tight text-foreground'>
                My Events
              </CardTitle>
              <div className='flex flex-wrap items-center justify-end gap-3'>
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
                    className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2'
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
            </CardHeader>

            <CardContent className='p-0' data-tour='event-list'>
              {isLoading ? (
                <EventDirectorySkeleton />
              ) : isError ? (
                <InlineNotice
                  icon={<Icon name='Warning2' size={16} />}
                  title='Events could not be loaded'
                  tone='risk'
                >
                  <div className='mt-1 flex flex-wrap items-center gap-3 text-sm'>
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
                  className='min-h-80 bg-surface border-0 rounded-none'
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
                <Table
                  className='table-fixed'
                  containerClassName='overflow-hidden rounded-xl border border-border/60 bg-surface shadow-none'
                >
                  <TableHeader className='bg-muted'>
                    <TableRow>
                      <TableHead className='w-[32%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground'>
                        Event
                      </TableHead>
                      <TableHead className='w-[22%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground'>
                        Services
                      </TableHead>
                      <TableHead className='w-[18%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground'>
                        Stage
                      </TableHead>
                      <TableHead className='w-[20%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground'>
                        Start Date
                      </TableHead>{' '}
                      <TableHead className='w-[20%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground'>
                        End Date
                      </TableHead>
                      <TableHead className='w-[8%] text-right text-[11px] uppercase tracking-[0.12em] text-muted-foreground'>
                        <span className='sr-only'>Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const status = getEventLifecycleStatus(item)
                      return (
                        <TableRow key={item.id} className='hover:bg-muted/50'>
                          <TableCell className='py-4'>
                            <Link
                              className='no-underline'
                              href={getEventLifecyclePath(
                                item.id,
                                item.status ?? 'PLANNING',
                                item.slug,
                              )}
                            >
                              <span className='block font-medium text-primary truncate'>
                                {displayName(item.name)}
                              </span>
                              <span className='mt-0.5 block text-xs text-foreground-muted/50'>
                                {eventTypeOptions.find(
                                  (option) => option.value === item.eventType,
                                )?.label ??
                                  item.eventType ??
                                  'Event'}
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell className='py-4'>
                            {item.totalServices > 0 ? (
                              <span className='text-xs'>
                                {item.completedServices} of {item.totalServices}{' '}
                                services
                              </span>
                            ) : (
                              <span className='text-xs text-foreground-muted/50'>
                                No services yet
                              </span>
                            )}
                          </TableCell>
                          <TableCell className='py-4'>
                            <Badge
                              className={cn(
                                'inline-flex h-6 items-center rounded-md px-2 text-xs font-light!',
                                statusPill[status],
                              )}
                            >
                              {getEventStatusLabel(status)}
                            </Badge>
                          </TableCell>
                          <TableCell className='py-4'>
                            {formatDateRange(item.startDate, null)}
                          </TableCell>
                          <TableCell className='py-4'>
                            {formatDateRange(item.endDate, null)}
                          </TableCell>
                          <TableCell className='py-4 text-right'>
                            <DeleteEventDialog
                              eventId={item.id}
                              eventName={displayName(item.name)}
                              status={item.status ?? 'PLANNING'}
                            />
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </section>

        {(paginated?.totalPages ?? 0) > 1 ? (
          <div className='mt-4 flex items-center justify-between'>
            <p className='m-0 text-xs text-foreground-muted'>
              Page {page + 1} of {paginated?.totalPages}
            </p>
            <div className='flex gap-2'>
              <MainButton
                isDisabled={page === 0}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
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
      </main>
    </div>
  )
}
