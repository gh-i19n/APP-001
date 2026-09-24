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
import { cn, formatDateRange } from '@eventorch/ui/lib/utils'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { DeleteEventDialog } from '../../components/delete-event-dialog'
import { EventCatalogShell } from '../../components/event-catalog-shell'
import { useEventList } from '../../hooks/use-planner-event'
import { getEventLifecyclePath } from '../../lib/event-routing'
import {
  eventTypeOptions,
  type EventApiListItem,
} from '../../types/orchestration'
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
const SEARCH_DEBOUNCE_MS = 250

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
  totalEvents,
}: {
  readonly items: readonly EventApiListItem[]
  readonly totalEvents: number
}) {
  const active = items.filter(
    (item) => item.status !== 'COMPLETED' && item.status !== 'CANCELLED',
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
      context: 'In progress',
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
    <section aria-labelledby="portfolio-summary-title">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id="portfolio-summary-title"
          className="text-lg font-semibold tracking-tight"
        >
          Portfolio snapshot
        </h2>
        <p className="m-0 text-xs text-foreground-muted">
          {totalEvents > items.length
            ? `Latest ${items.length} of ${totalEvents} events`
            : `${totalEvents} event${totalEvents === 1 ? '' : 's'}`}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((metric) => (
          <Card
            key={metric.label}
            className={cn(
              'min-h-36 px-0',
              metric.label === 'Next event' && 'sm:col-span-2 lg:col-span-2',
            )}
          >
            <CardContent className="flex flex-1 flex-col justify-between gap-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-normal text-foreground-muted">
                  {metric.label}
                </h3>
                <div className="bg-muted p-2 rounded-lg">
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-foreground-muted"
                    name={metric.icon}
                  />
                </div>
              </div>
              <div className="min-w-0">
                <p
                  className="truncate text-2xl font-semibold tracking-tight text-foreground tabular-nums"
                  title={metric.value}
                >
                  {metric.value}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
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
      aria-label="Loading events"
      className="divide-y divide-border rounded-xl bg-surface "
    >
      {[0, 1, 2].map((row) => (
        <div
          className="flex items-center justify-between gap-6 px-6 py-5"
          key={row}
        >
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      ))}
    </div>
  )
}

/** The organisation-level events workspace: orient, find an event, and act on portfolio signals. */
export function EventListView() {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [stageFilter, setStageFilter] = useState<LifecycleStatus | null>(null)
  const [page, setPage] = useState(0)
  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [search])
  const currentStage =
    stageFilter && stageFilter !== 'CANCELLED' ? stageFilter : undefined
  const eventStatus = stageFilter === 'CANCELLED' ? 'CANCELLED' : undefined
  const {
    data: paginated,
    isLoading,
    isError,
    error,
    refetch,
  } = useEventList({
    search: debouncedSearch || undefined,
    status: eventStatus,
    currentStage,
    page,
    size: PAGE_SIZE,
  })
  const {
    data: portfolio,
    isLoading: isPortfolioLoading,
    isError: isPortfolioError,
    refetch: refetchPortfolio,
  } = useEventList({ size: PORTFOLIO_SIZE })
  const allItems = paginated?.content ?? []
  const items = allItems
  const portfolioItems = portfolio?.content ?? []
  const portfolioCount = portfolio?.totalElements ?? 0
  useEffect(() => {
    const totalPages = paginated?.totalPages ?? 0
    if (page > 0 && page >= totalPages) {
      setPage(Math.max(0, totalPages - 1))
    }
  }, [page, paginated?.totalPages])
  const isFirstEventState =
    !isLoading &&
    !isError &&
    !search.trim() &&
    !stageFilter &&
    paginated?.totalElements === 0
  const showPortfolioSignals =
    !isFirstEventState &&
    !isPortfolioLoading &&
    !isPortfolioError &&
    portfolioCount > 0
  return (
    <EventCatalogShell contentClassName="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader
        display
        title="Events Overview"
        actions={
          !isFirstEventState ? (
            <MainButton
              data-tour="create-event"
              href="/events/new"
              icon={<Icon name="Add" />}
              isLeftIconVisible
              variant="primary"
            >
              Create event
            </MainButton>
          ) : undefined
        }
      />
      {isFirstEventState ? (
        <EmptyState
          className="min-h-[28rem] bg-surface"
          icon={<Icon name="Calendar" variant="Outline" />}
          title="Create your first event"
          titleAs="h2"
          description="Start with a brief and Eventorch will guide the event from Concept through Closeout."
          actions={
            <MainButton href="/events/new" variant="primary">
              Create your first event
            </MainButton>
          }
        />
      ) : null}

      {!isFirstEventState && isPortfolioLoading ? (
        <section
          aria-label="Loading portfolio snapshot"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[0, 1, 2, 3].map((item) => (
            <Skeleton className="h-36 rounded-xl" key={item} />
          ))}
        </section>
      ) : null}
      {!isFirstEventState && isPortfolioError ? (
        <InlineNotice
          icon={<Icon name="Warning2" size={16} />}
          title="Portfolio snapshot could not be loaded"
          tone="risk"
        >
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <span>
              Event results are still available below. Try again to load
              portfolio signals.
            </span>
            <MainButton
              onClick={() => void refetchPortfolio()}
              size="sm"
              variant="outline"
            >
              Try again
            </MainButton>
          </div>
        </InlineNotice>
      ) : null}
      {showPortfolioSignals ? (
        <>
          <PortfolioSummary
            items={portfolioItems}
            totalEvents={portfolioCount}
          />
          <section aria-label="Portfolio signals">
            <p className="mb-3 text-xs text-foreground-muted">
              Snapshot metrics and upcoming dates use the latest{' '}
              {portfolioItems.length} of {portfolioCount} events. Collaboration
              signals and your work queue are organization-wide.
            </p>
            <div className="grid items-start gap-6 lg:grid-cols-3">
              <NeedsAttentionWidget items={portfolioItems} />
              <UpcomingEvents items={portfolioItems} />
              <OpenItemsWidget />
            </div>
          </section>
        </>
      ) : null}

      {!isFirstEventState ? (
        <section>
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 py-4">
              <CardTitle className="text-xl font-semibold tracking-tight text-foreground">
                My Events
              </CardTitle>
              <div className="flex flex-wrap items-center justify-end gap-3">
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
                    aria-label="Filter events by lifecycle stage"
                    className="min-h-11 w-full sm:min-h-9 sm:w-64"
                  >
                    <SelectValue placeholder="Filter by stage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All stages</SelectItem>
                    {stageOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="relative w-full sm:w-72">
                  <Icon
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    name="SearchNormal"
                    size={15}
                  />
                  <Input
                    aria-label="Search events"
                    className="h-11 pl-9 placeholder:font-light sm:h-9"
                    id="event-search"
                    name="search"
                    onChange={(event) => {
                      setSearch(event.target.value)
                      setPage(0)
                    }}
                    placeholder="Search by event name"
                    type="search"
                    value={search}
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0" data-tour="event-list">
              {isLoading ? (
                <EventDirectorySkeleton />
              ) : isError ? (
                <InlineNotice
                  icon={<Icon name="Warning2" size={16} />}
                  title="Events could not be loaded"
                  tone="risk"
                >
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                    <span>
                      {(error as Error)?.message ||
                        'Check your connection and try again.'}
                    </span>
                    <MainButton
                      onClick={() => void refetch()}
                      size="sm"
                      variant="outline"
                    >
                      Try again
                    </MainButton>
                  </div>
                </InlineNotice>
              ) : items.length === 0 ? (
                <EmptyState
                  className="min-h-80 rounded-none border-0 bg-surface"
                  icon={<Icon name="SearchNormal" variant="Outline" />}
                  title="No events match this view"
                  description="Try another lifecycle stage or clear the current search."
                  actions={
                    <MainButton
                      onClick={() => {
                        setSearch('')
                        setDebouncedSearch('')
                        setStageFilter(null)
                        setPage(0)
                      }}
                      variant="outline"
                    >
                      Clear filters
                    </MainButton>
                  }
                />
              ) : (
                <Table
                  className="min-w-[720px] table-fixed"
                  containerClassName="rounded-xl border border-border/60 bg-surface shadow-none"
                >
                  <TableHeader className="bg-muted">
                    <TableRow>
                      <TableHead className="w-[30%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        Event
                      </TableHead>
                      <TableHead className="w-[18%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        Services
                      </TableHead>
                      <TableHead className="w-[16%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        Stage
                      </TableHead>
                      <TableHead className="w-[15%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        Start Date
                      </TableHead>
                      <TableHead className="w-[15%] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        End Date
                      </TableHead>
                      <TableHead className="w-[6%] text-right text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const status = getEventLifecycleStatus(item)
                      return (
                        <TableRow key={item.id} className="hover:bg-muted/50">
                          <TableCell className="py-4">
                            <Link
                              className="no-underline"
                              href={getEventLifecyclePath(
                                item.id,
                                item.status ?? 'PLANNING',
                                item.slug,
                              )}
                            >
                              <span className="block font-medium text-primary truncate">
                                {displayName(item.name)}
                              </span>
                              <span className="mt-0.5 block text-xs text-foreground-muted/50">
                                {eventTypeOptions.find(
                                  (option) => option.value === item.eventType,
                                )?.label ??
                                  item.eventType ??
                                  'Event'}
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell className="py-4">
                            {item.totalServices > 0 ? (
                              <span className="text-xs">
                                {item.completedServices} of {item.totalServices}{' '}
                                services
                              </span>
                            ) : (
                              <span className="text-xs text-foreground-muted/50">
                                No services yet
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="py-4">
                            <Badge
                              className={cn(
                                'inline-flex h-6 items-center rounded-md px-2 text-xs font-light!',
                                statusPill[status],
                              )}
                            >
                              {getEventStatusLabel(status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-4">
                            {formatDateRange(item.startDate, null)}
                          </TableCell>
                          <TableCell className="py-4">
                            {formatDateRange(item.endDate, null)}
                          </TableCell>
                          <TableCell className="py-4 text-right">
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
      ) : null}

      {(paginated?.totalPages ?? 0) > 1 ? (
        <div className="mt-4 flex items-center justify-between">
          <p className="m-0 text-xs text-foreground-muted">
            Showing {page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, paginated?.totalElements ?? 0)} of{' '}
            {paginated?.totalElements ?? 0} events · Page {page + 1} of{' '}
            {paginated?.totalPages}
          </p>
          <div className="flex gap-2">
            <MainButton
              isDisabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              size="sm"
              variant="outline"
            >
              Previous
            </MainButton>
            <MainButton
              isDisabled={page + 1 >= (paginated?.totalPages ?? 0)}
              onClick={() => setPage((current) => current + 1)}
              size="sm"
              variant="outline"
            >
              Next
            </MainButton>
          </div>
        </div>
      ) : null}
    </EventCatalogShell>
  )
}
