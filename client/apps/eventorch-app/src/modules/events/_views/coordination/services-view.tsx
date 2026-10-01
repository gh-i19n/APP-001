'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageContainer } from '@eventorch/ui/components/page-container'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@eventorch/ui/components/toggle-group'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { useSession } from '@/lib/session'
import {
  useCoordinationCommercialWorkspace,
} from '../../hooks/use-corporate-plan'
import {
  useEventAuthorization,
  useEventTeamMembers,
} from '../../hooks/use-planner-event'
import { canEventAction, canSourceService } from '../../lib/event-authorization'
import type {
  DeliveryPackage,
  ServiceEngagement,
} from '../../types/coordination-commercial'
import { DesignShell } from '../dashboards/shared/design-shell'
import {
  DELIVERY_STRATEGY_LABELS,
  ENGAGEMENT_PHASES,
  ENGAGEMENT_STATUS_LABELS,
  type EngagementPhaseKey,
  engagementPhase,
} from './planner-language'

/** Formats a provider need with the event's own currency, no decimals. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0)
}

/** Turns an ISO date into a short, human month/day/year. Returns null if absent. */
function formatDate(iso: string | null): string | null {
  if (!iso) return null
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return null
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

// Each sourcing phase gets one restrained text colour — no pills, no dots. The
// only phase that demands attention (still needs sourcing) reads warning; work
// that is moving or secured reads primary; finished work reads success; the
// rest stays quiet. This keeps the register scannable without decoration.
const PHASE_TONE: Record<EngagementPhaseKey, string> = {
  TO_SOURCE: 'text-warning',
  IN_MARKET: 'text-primary',
  SECURED: 'text-primary',
  IN_DELIVERY: 'text-primary',
  DELIVERED: 'text-success',
  CANCELLED: 'text-foreground-muted',
}

/** One flattened provider need paired with the package that owns it. */
interface ServiceNeed {
  readonly engagement: ServiceEngagement
  readonly deliveryPackage: DeliveryPackage
}

interface SourcingPositionProps {
  readonly currency: string
  readonly needs: readonly ServiceNeed[]
}

/** Summarises sourcing work with the same metric-card pattern as Master Plan. */
function SourcingPosition({ currency, needs }: SourcingPositionProps) {
  const estimatedTotal = needs.reduce(
    (sum, need) => sum + (need.engagement.estimatedAmount ?? 0),
    0,
  )
  const countInPhase = (...keys: EngagementPhaseKey[]) =>
    needs.filter((need) =>
      keys.includes(engagementPhase(need.engagement.lifecycleStatus)),
    ).length
  const toSource = countInPhase('TO_SOURCE')

  const figures: readonly {
    readonly icon: AnyIconName
    readonly label: string
    readonly value: string
    readonly tone?: string
  }[] = [
    { icon: 'Briefcase', label: 'External services', value: String(needs.length) },
    {
      icon: 'WalletMoney',
      label: 'Estimated spend',
      value: formatMoney(estimatedTotal, currency),
    },
    {
      icon: 'SearchNormal',
      label: 'To source',
      value: String(toSource),
      tone: PHASE_TONE.TO_SOURCE,
    },
    {
      icon: 'DocumentText',
      label: 'In market',
      value: String(countInPhase('IN_MARKET')),
    },
    {
      icon: 'TickCircle',
      label: 'Secured & delivering',
      value: String(countInPhase('SECURED', 'IN_DELIVERY', 'DELIVERED')),
    },
  ]

  return (
    <section
      aria-label='Sourcing position'
      className={cn('mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5')}
    >
      {figures.map((figure) => (
        <dl
          className={cn(
            'flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5',
          )}
          key={figure.label}
        >
          <div className={cn('flex items-center gap-3')}>
            <span
              aria-hidden='true'
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted',
              )}
            >
              <Icon name={figure.icon} size={16} />
            </span>
            <dt className={cn('min-w-0 text-sm text-foreground-muted')}>
              {figure.label}
            </dt>
          </div>
          <dd
            className={cn(
              'mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground',
              figure.tone,
            )}
          >
            <NumericText>{figure.value}</NumericText>
          </dd>
        </dl>
      ))}
    </section>
  )
}

interface ServiceRowProps {
  readonly need: ServiceNeed
  readonly currency: string
  readonly sourceHref: string | null
}

/**
 * One provider need in the register: what it is, what it supports, what it is
 * estimated to cost, and where it sits in the sourcing funnel. The compact
 * per-row action opens that service's own workspace — where its whole life
 * (need → estimate → sourcing → award → delivery → acceptance) is worked in one
 * place. Services projects and hands off; it never mutates the model itself.
 */
function ServiceRow({ need, currency, sourceHref }: ServiceRowProps) {
  const { engagement } = need
  const phase = engagementPhase(engagement.lifecycleStatus)
  const target = formatDate(engagement.targetDeliveryDate)
  const isSourceable = phase === 'TO_SOURCE' || phase === 'IN_MARKET'
  // A service that carries no money yet (null or 0) still renders as "US$0", so
  // flag the figure in the danger tone: an un-costed provider need is a gap the
  // planner needs to close before it can be sourced against a real budget.
  const uncosted = !engagement.estimatedAmount

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3 py-4',
        'md:grid-cols-[1fr_auto] md:items-start md:gap-6',
      )}
    >
      <div className={cn('min-w-0')}>
        <div className={cn('flex flex-wrap items-baseline gap-x-3 gap-y-1')}>
          <p className={cn('m-0 text-sm font-semibold text-foreground')}>
            {engagement.name}
          </p>
          <span className={cn('text-xs font-medium', PHASE_TONE[phase])}>
            {ENGAGEMENT_STATUS_LABELS[engagement.lifecycleStatus]}
          </span>
        </div>
        <p
          className={cn(
            'm-0 mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted',
          )}
        >
          {engagement.brief}
        </p>
        <p className={cn('m-0 mt-2 text-xs text-foreground-muted')}>
          <NumericText>
            {target ? `Target delivery ${target}` : 'No target delivery date'}
          </NumericText>
        </p>
      </div>

      <div
        className={cn(
          'flex items-center justify-between gap-4 md:flex-col md:items-end md:justify-start md:gap-2',
        )}
      >
        <div className={cn('md:text-right')}>
          <p
            className={cn(
              'm-0 text-sm font-semibold',
              // uncosted ? 'text-danger' : 'text-foreground',
            )}
          >
            <NumericText>
              {formatMoney(engagement.estimatedAmount, currency)}
            </NumericText>
          </p>
          <p
            className={cn(
              'm-0 text-xs',
              // uncosted ? 'text-danger' : 'text-foreground-muted',
              // uncosted ? 'text-danger' : 'text-foreground-muted',
            )}
          >
            {uncosted ? 'Needs estimate' : 'estimated'}
          </p>
        </div>
        {sourceHref && !uncosted ? (
          <MainButton href={sourceHref} size='sm' variant='primaryOutline'>
            {isSourceable ? 'Source' : 'View sourcing'}
          </MainButton>
        ) : null}
      </div>
    </div>
  )
}

interface PackageGroupProps {
  readonly deliveryPackage: DeliveryPackage
  readonly needs: readonly ServiceNeed[]
  readonly currency: string
  readonly ownerName: string | null
  readonly masterPlanHref: string | null
  readonly workspaceHref: (need: ServiceNeed) => string | null
}

/**
 * All of one package's provider needs, under a single package header. Grouping
 * by the delivery package — the accountability boundary from ADR-020 — replaces
 * the old flat grid that repeated the same package name on every card, and lets
 * the planner read external work in terms of the outcome it belongs to.
 */
function PackageGroup({
  deliveryPackage,
  needs,
  currency,
  ownerName,
  masterPlanHref,
  workspaceHref,
}: PackageGroupProps) {
  const subtotal = needs.reduce(
    (sum, need) => sum + (need.engagement.estimatedAmount ?? 0),
    0,
  )

  return (
    <section className={cn('mt-8')}>
      <div className={cn('flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1')}>
        <div className={cn('min-w-0')}>
          <p className={cn('m-0 text-xs font-semibold uppercase tracking-widest text-primary')}>
            <NumericText>{deliveryPackage.packageCode}</NumericText>
          </p>
          {masterPlanHref ? (
            <a
              className={cn(
                'mt-1 inline-block text-base font-semibold tracking-tight text-foreground no-underline hover:text-primary',
              )}
              href={masterPlanHref}
            >
              {deliveryPackage.name}
            </a>
          ) : (
            <p className={cn('m-0 mt-1 text-base font-semibold tracking-tight text-foreground')}>
              {deliveryPackage.name}
            </p>
          )}
          <p className={cn('m-0 mt-1 text-xs text-foreground-muted')}>
            {DELIVERY_STRATEGY_LABELS[deliveryPackage.deliveryStrategy]}
            {ownerName ? ` · ${ownerName}` : ''}
          </p>
        </div>
        <p className={cn('m-0 text-xs text-foreground-muted')}>
          <NumericText>
            {`${needs.length} service${needs.length === 1 ? '' : 's'} · ${formatMoney(subtotal, currency)} estimated`}
          </NumericText>
        </p>
      </div>

      <div className={cn('mt-2 divide-y divide-border rounded-xl bg-surface px-5')}>
        {needs.map((need) => (
          <ServiceRow
            key={need.engagement.id}
            currency={currency}
            need={need}
            sourceHref={workspaceHref(need)}
          />
        ))}
      </div>
    </section>
  )
}

/**
 * Coordination Services — the external-delivery register. It projects every
 * provider need across the event's delivery packages, shows how much each is
 * estimated to cost and where it sits in the sourcing funnel, and hands off to
 * Vendors to actually source it. Master Plan owns the package model and Vendors
 * runs procurement; this page reads and routes, it never mutates the service
 * model itself.
 */
export function ServicesView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId)
  const teamQuery = useEventTeamMembers(eventId ?? '')
  const authorization = useEventAuthorization(eventId)
  const { data: session } = useSession()
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null
  // Sourcing is a governance action, so only a coordination governor sees the
  // routes into Vendors. Everyone else reads the register (navigation to a
  // mutation surface would only dead-end at a permission wall on Vendors).
  const canSource = canEventAction(actor, 'GOVERN_COORDINATION')
  const currentTeamMemberId =
    teamQuery.data?.find((member) => member.userId === session?.user.id)?.id ??
    null

  const [phaseFilter, setPhaseFilter] = useState<EngagementPhaseKey | 'ALL'>(
    'ALL',
  )

  const workspace = workspaceQuery.data
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? 'GBP'

  // Resolve a package's accountable owner name once, so each group can show who
  // is answerable for its external work without re-scanning the team list.
  const teamById = useMemo(() => {
    const map = new Map<string, string>()
    for (const member of teamQuery.data ?? []) map.set(member.id, member.name)
    return map
  }, [teamQuery.data])

  // Active packages only (cancelled packages keep their history on Master Plan,
  // but their provider needs are not live sourcing work).
  const activePackages = useMemo(
    () =>
      (workspace?.packages ?? []).filter(
        (item) => item.lifecycleStatus !== 'CANCELLED',
      ),
    [workspace?.packages],
  )

  // Every live provider need, paired with its package, excluding cancelled
  // engagements (noise in a sourcing register).
  const allNeeds = useMemo<ServiceNeed[]>(
    () =>
      activePackages.flatMap((deliveryPackage) =>
        deliveryPackage.serviceEngagements
          .filter(
            (engagement) =>
              engagementPhase(engagement.lifecycleStatus) !== 'CANCELLED',
          )
          .map((engagement) => ({ engagement, deliveryPackage })),
      ),
    [activePackages],
  )

  // Only offer filter options for phases that actually have work in them, so we
  // never render controls for an empty collection.
  const presentPhases = useMemo(
    () =>
      ENGAGEMENT_PHASES.filter((phase) =>
        allNeeds.some(
          (need) => engagementPhase(need.engagement.lifecycleStatus) === phase.key,
        ),
      ),
    [allNeeds],
  )

  const visibleNeeds =
    phaseFilter === 'ALL'
      ? allNeeds
      : allNeeds.filter(
          (need) => engagementPhase(need.engagement.lifecycleStatus) === phaseFilter,
        )

  // Re-group the visible needs back under their package, preserving package
  // order as it appears in the workspace.
  const groups = useMemo(() => {
    const byPackage = new Map<string, ServiceNeed[]>()
    for (const need of visibleNeeds) {
      const bucket = byPackage.get(need.deliveryPackage.id) ?? []
      bucket.push(need)
      byPackage.set(need.deliveryPackage.id, bucket)
    }
    return activePackages
      .filter((item) => byPackage.has(item.id))
      .map((item) => ({
        deliveryPackage: item,
        needs: byPackage.get(item.id) ?? [],
      }))
  }, [activePackages, visibleNeeds])

  const toSourceCount = allNeeds.filter(
    (need) => engagementPhase(need.engagement.lifecycleStatus) === 'TO_SOURCE',
  ).length

  // A coordinator may open only the service assigned to them. A Package Lead
  // owns every provider service in their package; the Lead Planner owns all.
  const workspaceHref = (need: ServiceNeed): string | null =>
    eventId &&
    canSourceService(
      actor,
      need.deliveryPackage,
      need.engagement,
      currentTeamMemberId,
    )
      ? `/events/${eventId}/coordination/services/${need.engagement.id}`
      : null

  const masterPlanHref = (packageId: string): string | null =>
    eventId
      ? `/events/${eventId}/coordination/master-plan?packageId=${packageId}`
      : null

  const hasNeeds = allNeeds.length > 0
  const hasPackages = activePackages.length > 0

  return (
    <DesignShell active='coordination'>
      {() => (
        <PageContainer as="section" className={cn('pb-12 pt-8 lg:pb-16')}>
          <PageHeader
            actions={
              canSource && eventId && toSourceCount > 0 ? (
                <MainButton
                  href={`/events/${eventId}/coordination/vendors`}
                  icon={<Icon name='People' size={14} />}
                  isLeftIconVisible
                  variant='primary'
                >
                  Start sourcing
                </MainButton>
              ) : undefined
            }
            description='Every outcome that needs an outside provider, what it is estimated to cost, and how far each need has moved toward a signed vendor.'
            title='Source every external provider need'
          />

          {workspaceQuery.isError ? (
            <InlineNotice
              className={cn('mt-6')}
              icon={<Icon name='Warning2' size={16} />}
              title='Services could not be loaded'
              tone='danger'
            >
              <div
                className={cn(
                  'mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted',
                )}
              >
                <span>
                  We could not retrieve the provider needs for this event.
                </span>
                <MainButton
                  onClick={() => void workspaceQuery.refetch()}
                  size='sm'
                  variant='outline'
                >
                  Try again
                </MainButton>
              </div>
            </InlineNotice>
          ) : null}

          {/* Loading: a summary placeholder plus a couple of row skeletons, so
              the page has shape before the data lands rather than flashing blank. */}
          {workspaceQuery.isLoading ? (
            <div className={cn('mt-7')}>
              <Skeleton className={cn('h-28 w-full rounded-xl')} />
              <div className={cn('mt-8 space-y-3')}>
                <Skeleton className={cn('h-5 w-56')} />
                <Skeleton className={cn('h-24 w-full rounded-xl')} />
              </div>
            </div>
          ) : null}

          {/* Missing prerequisite: no packages exist yet, so there is nothing to
              source. Route the planner back to where packages are created. */}
          {!workspaceQuery.isLoading && !workspaceQuery.isError && !hasPackages ? (
            <EmptyState
              className={cn('mt-6 bg-surface border border-border')}
              icon={<Icon name='Element3' size={20} />}
              title='No delivery packages yet'
              description='External services live inside delivery packages. Structure the plan on the Master Plan first, then any outside support becomes a service to source here.'
              actions={
                eventId ? (
                  <MainButton
                    href={`/events/${eventId}/coordination/master-plan`}
                    variant='primary'
                  >
                    Go to Master Plan
                  </MainButton>
                ) : undefined
              }
            />
          ) : null}

          {/* True empty: packages exist but none needs an external provider —
              e.g. everything is delivered internally. Explain rather than nag. */}
          {!workspaceQuery.isLoading &&
          !workspaceQuery.isError &&
          hasPackages &&
          !hasNeeds ? (
            <EmptyState
              className={cn('mt-6 bg-surface border border-border')}
              icon={<Icon name='Briefcase' size={20} />}
              title='No external services needed yet'
              description='None of the current delivery packages need outside support. Add a provider service to a package on the Master Plan when a need calls for one.'
              actions={
                eventId ? (
                  <MainButton
                    href={`/events/${eventId}/coordination/master-plan`}
                    variant='outline'
                  >
                    Open Master Plan
                  </MainButton>
                ) : undefined
              }
            />
          ) : null}

          {!workspaceQuery.isLoading && !workspaceQuery.isError && hasNeeds ? (
            <>
              <SourcingPosition currency={currency} needs={allNeeds} />

              {/* Phase filter — only phases with work appear, plus an All reset.
                  A single-select toggle keeps the register to one funnel slice. */}
              {presentPhases.length > 1 ? (
                <div className={cn('mt-8')}>
                  <ToggleGroup
                    aria-label='Filter services by sourcing phase'
                    // Radix single-select deselects when the active item is
                    // clicked again (empty next); we keep one slice always
                    // selected, so an empty value is treated as a no-op.
                    onValueChange={(next) => {
                      if (next) setPhaseFilter(next as EngagementPhaseKey | 'ALL')
                    }}
                    size='sm'
                    type='single'
                    value={phaseFilter}
                    variant='outline'
                  >
                    <ToggleGroupItem value='ALL'>All</ToggleGroupItem>
                    {presentPhases.map((phase) => (
                      <ToggleGroupItem key={phase.key} value={phase.key}>
                        {phase.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              ) : null}

              {/* Filtered-empty: a phase was chosen that has no services after
                  all (defensive — options are pre-filtered, but the state is
                  cheap and keeps the filter honest). */}
              {groups.length === 0 ? (
                <EmptyState
                  className={cn('mt-6 bg-surface border border-border')}
                  icon={<Icon name='SearchNormal' size={20} />}
                  title='No services in this phase'
                  description='No provider needs are currently at this stage of sourcing.'
                  actions={
                    <MainButton
                      onClick={() => setPhaseFilter('ALL')}
                      variant='outline'
                    >
                      Show all services
                    </MainButton>
                  }
                />
              ) : (
                groups.map((group) => {
                  const owner = group.deliveryPackage.packageTeam.find(
                    (member) => member.role === 'ACCOUNTABLE',
                  )
                  return (
                    <PackageGroup
                      key={group.deliveryPackage.id}
                      currency={currency}
                      deliveryPackage={group.deliveryPackage}
                      masterPlanHref={masterPlanHref(group.deliveryPackage.id)}
                      needs={group.needs}
                      ownerName={
                        owner ? (teamById.get(owner.teamMemberId) ?? null) : null
                      }
                      workspaceHref={workspaceHref}
                    />
                  )
                })
              )}
            </>
          ) : null}
        </PageContainer>
      )}
    </DesignShell>
  )
}
