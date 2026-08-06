'use client'

import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  useBaselineCoordinationMutation,
  useApplyDeliveryPackageTemplateMutation,
  useCoordinationCommercialWorkspace,
} from '../../hooks/use-corporate-plan'
import { useEventActivity } from '../../hooks/use-collaboration'
import {
  useEventAuthorization,
  useEventTeamMembers,
} from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import type { CommercialPosition } from '../../types/coordination-commercial'
import { DesignShell } from '../dashboards/shared/design-shell'
import {
  CreateDeliveryPackageDialog,
  type DeliveryPackageDraft,
} from './create-delivery-package-dialog'
import { DeliveryPackageBlueprintPanel } from './delivery-package-blueprint-panel'
import { DeliveryPackageBoard } from './delivery-package-board'

/** Formats a commercial projection with the event's own currency. */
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

interface CommercialControlProps {
  readonly currency: string
  readonly isLoading: boolean
  readonly position?: CommercialPosition | null
}

/** Keeps budget authority and package consumption together as one commercial control. */
function CommercialControl({
  currency,
  isLoading,
  position,
}: CommercialControlProps) {
  const entries = [
    { label: 'Authorised', value: position?.authorised, emphasis: true },
    { label: 'Available to plan', value: position?.availableToAllocate },
    { label: 'Allocated to packages', value: position?.allocated },
    { label: 'Committed', value: position?.committed },
  ]

  return (
    <section
      aria-label='Commercial control'
      className={cn(
        'mt-7 rounded-xl bg-surface-subtle px-5 py-5 shadow-xs lg:px-6',
      )}
    >
      <div className={cn('flex flex-wrap items-end justify-between gap-2')}>
        <div>
          <p className={cn('m-0 text-xs font-semibold text-foreground')}>
            Commercial control
          </p>
        </div>
      </div>
      <div className={cn('mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4')}>
        {entries.map((entry) => (
          <div key={entry.label}>
            <p className={cn('m-0 text-xs')}>{entry.label}</p>
            {isLoading ? (
              <Skeleton className={cn('mt-2 h-7 w-32')} />
            ) : (
              // NumericText sets only the figure's digits in the mono family
              // with tabular figures (stable column widths), leaving the
              // currency symbol on the sans stack — the same money treatment
              // the portfolio summary uses on /events. The size/weight ladder
              // (2xl for the authorised ceiling, lg for the rest) is unchanged.
              <p
                className={cn(
                  'm-0 mt-2 font-semibold tracking-tight text-foreground text-xl',
                  entry.emphasis && 'text-success font-bold',
                )}
              >
                <NumericText>{formatMoney(entry.value, currency)}</NumericText>
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

/** Renders the latest package audit entries without turning an empty log into another large card. */
function PackageHistory({
  eventId,
  entries,
  isLoading,
}: {
  readonly eventId?: string
  readonly entries: readonly {
    readonly id: string
    readonly summary: string
    readonly createdAt: string
  }[]
  readonly isLoading: boolean
}) {
  return (
    <section className={cn('mt-10 border-t border-border pt-7')}>
      <div className={cn('flex flex-wrap items-end justify-between gap-3')}>
        <div>
          <h2
            className={cn(
              'm-0 text-lg font-semibold tracking-tight text-foreground',
            )}
          >
            Recent plan activity
          </h2>
          <p className={cn('m-0 mt-1 text-sm font-light')}>
            Package lifecycle and commercial changes are retained in the event
            record.
          </p>
        </div>
        {eventId ? (
          <MainButton
            href={`/events/${eventId}/activity`}
            size='sm'
            variant='ghost'
          >
            View all activity
          </MainButton>
        ) : null}
      </div>
      {isLoading ? (
        <div className={cn('mt-4 space-y-3')}>
          <Skeleton className={cn('h-4 w-3/5')} />
          <Skeleton className={cn('h-4 w-2/5')} />
        </div>
      ) : entries.length ? (
        <ol
          className={cn(
            'm-0 mt-4 divide-y divide-border rounded-xl bg-surface px-5 shadow-xs',
          )}
        >
          {entries.map((entry) => (
            <li className={cn('flex items-start gap-3 py-4')} key={entry.id}>
              <Icon
                className={cn('mt-0.5 shrink-0 text-primary')}
                name='Clock'
                size={15}
              />
              <div className={cn('min-w-0')}>
                <p className={cn('m-0 text-sm text-foreground')}>
                  {entry.summary}
                </p>
                {/* Timestamp digits go through NumericText so the date/time
                    numerals render as tabular mono data while "Jun"/"PM" stay
                    on the sans stack — the same number treatment used across
                    the concept lifecycle pages. */}
                <p className={cn('m-0 mt-1 text-xs')}>
                  <NumericText>
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(entry.createdAt))}
                  </NumericText>
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <InlineNotice
          className={cn('mt-4')}
          icon={<Icon name='Clock' size={15} />}
          title='Activity will build with the plan'
          tone='neutral'
        >
          Package creation, ownership, budget and provider changes will appear
          here.
        </InlineNotice>
      )}
    </section>
  )
}

/**
 * Coordination mission control. It rolls approved Concept intent into owned,
 * costed delivery packages and routes detailed execution into each package's
 * persistent workspace.
 */
export function MasterPlanView() {
  const params = useParams<{ readonly eventId?: string }>()
  const searchParams = useSearchParams()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId)
  const activityQuery = useEventActivity(eventId)
  const teamQuery = useEventTeamMembers(eventId ?? '')
  const authorization = useEventAuthorization(eventId)
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null
  const canGovernCoordination = canEventAction(actor, 'GOVERN_COORDINATION')
  const canApprovePlan = canEventAction(actor, 'APPROVE_PLAN')
  const baseline = useBaselineCoordinationMutation(eventId)
  const applyTemplate = useApplyDeliveryPackageTemplateMutation(eventId)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [packageDraft, setPackageDraft] = useState<DeliveryPackageDraft | null>(
    null,
  )
  const workspace = workspaceQuery.data
  const canCreatePackage =
    canGovernCoordination && Boolean(workspace?.guardrail?.confirmedAt)
  const activePackages =
    workspace?.packages.filter(
      (item) => item.lifecycleStatus !== 'CANCELLED',
    ) ?? []
  const archivedPackages =
    workspace?.packages.filter(
      (item) => item.lifecycleStatus === 'CANCELLED',
    ) ?? []
  const packageActivity =
    activityQuery.data
      ?.filter((entry) => entry.entityType === 'DELIVERY_PACKAGE')
      .slice(0, 5) ?? []
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? 'GBP'

  return (
    <DesignShell active='coordination'>
      {() => (
        <section
          className={cn(
            'mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-16',
          )}
        >
          <PageHeader
            display
            actions={
              <>
                {eventId ? (
                  <MainButton
                    href={`/events/${eventId}/coordination/timeline`}
                    icon={<Icon name='Diagram' size={14} />}
                    isLeftIconVisible
                    variant='outline'
                  >
                    Timeline & dependencies
                  </MainButton>
                ) : null}
                {activePackages.length ? (
                  <MainButton
                    icon={<Icon name='Plus' size={14} />}
                    isDisabled={!canCreatePackage}
                    isLeftIconVisible
                    onClick={() => setTemplatesOpen(true)}
                    variant='primary'
                  >
                    Add package
                  </MainButton>
                ) : null}
              </>
            }
            description='Structure every outcome as a delivery package with one owner, clear scope, commercial authority, provider needs, tasks, and approval evidence.'
            eyebrow='Coordination · Master plan'
            title='Turn the approved Concept into owned delivery'
          />

          {workspaceQuery.isError ? (
            <InlineNotice
              className={cn('mt-6')}
              icon={<Icon name='AlertCircle' size={16} />}
              title='Master Plan could not be loaded'
              tone='risk'
            >
              <div
                className={cn(
                  'mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted',
                )}
              >
                <span>
                  We could not retrieve the current package and commercial
                  position.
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

          {!workspace?.guardrail?.confirmedAt &&
          !workspaceQuery.isLoading &&
          !workspaceQuery.isError ? (
            <InlineNotice
              className={cn('mt-6')}
              icon={<Icon name='AlertTriangle' size={16} />}
              title='Commercial authority is required'
              tone='warn'
            >
              <div
                className={cn(
                  'mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted',
                )}
              >
                <span>
                  Confirm the client target and maximum budget before allocating
                  money to delivery packages.
                </span>
                {eventId ? (
                  <MainButton
                    href={`/events/${eventId}/concept/commercial`}
                    size='sm'
                    variant='outline'
                  >
                    Open Budget Estimate
                  </MainButton>
                ) : null}
              </div>
            </InlineNotice>
          ) : null}

          <CommercialControl
            currency={currency}
            isLoading={workspaceQuery.isLoading}
            position={workspace?.position}
          />

          <section className={cn('mt-10')}>
            <div
              className={cn('flex flex-wrap items-end justify-between gap-3')}
            >
              <div>
                <h2
                  className={cn(
                    'm-0 text-2xl font-semibold tracking-tight text-foreground',
                  )}
                >
                  Delivery plan
                </h2>
                {/* The package count is data, so NumericText sets its digits in
                    tabular mono; the fallback copy has no numerals and passes
                    through untouched. */}
                <p className={cn('m-0 mt-1 text-sm font-light')}>
                  <NumericText>
                    {activePackages.length
                      ? `${activePackages.length} active package${activePackages.length === 1 ? '' : 's'} connecting scope, ownership and commercial delivery.`
                      : 'Begin with a recommended package or define a custom outcome from the approved Concept.'}
                  </NumericText>
                </p>
              </div>
              {activePackages.length ? (
                <MainButton
                  icon={<Icon name='Plus' size={14} />}
                  isDisabled={!canCreatePackage}
                  isLeftIconVisible
                  onClick={() => setTemplatesOpen(true)}
                  size='sm'
                  variant='outline'
                >
                  Add another package
                </MainButton>
              ) : null}
            </div>
            {!workspaceQuery.isError ? (
              <DeliveryPackageBoard
                eventId={eventId}
                initialPackageId={searchParams.get('packageId')}
                isLoading={workspaceQuery.isLoading}
                packages={activePackages}
                teamMembers={teamQuery.data ?? []}
                canCreate={canCreatePackage}
                onCreate={() => setTemplatesOpen(true)}
              />
            ) : null}
          </section>

          {archivedPackages.length ? (
            <section className={cn('mt-8 border-t border-border pt-6')}>
              <div className={cn('flex items-center justify-between gap-3')}>
                <div>
                  <h2
                    className={cn('m-0 text-sm font-semibold text-foreground')}
                  >
                    Archived packages
                  </h2>
                  <p className={cn('m-0 mt-1 text-xs font-light')}>
                    Cancelled packages retain their planning and commercial
                    history.
                  </p>
                </div>
                <MainButton
                  onClick={() => setShowArchived((current) => !current)}
                  size='sm'
                  variant='outline'
                >
                  <NumericText>
                    {`${showArchived ? 'Hide' : 'Show'} archived (${archivedPackages.length})`}
                  </NumericText>
                </MainButton>
              </div>
              {showArchived ? (
                <DeliveryPackageBoard
                  archived
                  canCreate={false}
                  eventId={eventId}
                  isLoading={workspaceQuery.isLoading}
                  packages={archivedPackages}
                  teamMembers={teamQuery.data ?? []}
                  onCreate={() => undefined}
                />
              ) : null}
            </section>
          ) : null}

          {activePackages.length ? (
            <section
              className={cn(
                'mt-10 rounded-xl bg-primary-subtle p-6 shadow-xs sm:flex sm:items-center sm:justify-between sm:gap-6',
              )}
            >
              <div>
                {/* Eyebrow uses the system signature (capitalize + wide
                    tracking, primary colour) shared by every PageHeader and
                    section eyebrow across the lifecycle pages, rather than a
                    bespoke all-caps literal. */}
                <p
                  className={cn(
                    'm-0 text-xs font-semibold capitalize tracking-widest text-primary',
                  )}
                >
                  Delivery baseline
                </p>
                <h2
                  className={cn(
                    'm-0 mt-2 text-xl font-semibold tracking-tight text-foreground',
                  )}
                >
                  <NumericText>
                    {workspace?.plan?.latestBaselineVersion
                      ? `Approved plan version ${workspace.plan.latestBaselineVersion}`
                      : 'Ready to approve the delivery plan?'}
                  </NumericText>
                </h2>
                <p className={cn('m-0 mt-1 max-w-2xl text-sm font-light')}>
                  Check Readiness first. Approval freezes the agreed packages,
                  owners, dates, outputs, services, and budget as an auditable
                  version.
                </p>
              </div>
              <MainButton
                className={cn('mt-4 sm:mt-0')}
                icon={<Icon name='CheckCircle' size={14} />}
                isDisabled={
                  !canApprovePlan || !workspace?.plan || baseline.isPending
                }
                isLeftIconVisible
                isLoading={baseline.isPending}
                onClick={() => baseline.mutate(undefined)}
                variant='primary'
              >
                {baseline.isPending
                  ? 'Approving plan…'
                  : workspace?.plan?.latestBaselineVersion
                    ? 'Approve updated plan'
                    : 'Approve plan for delivery'}
              </MainButton>
            </section>
          ) : null}

          <PackageHistory
            entries={packageActivity}
            eventId={eventId}
            isLoading={activityQuery.isLoading}
          />

          <DeliveryPackageBlueprintPanel
            open={templatesOpen}
            packages={activePackages}
            onCreateCustom={() => {
              setTemplatesOpen(false)
              setPackageDraft(null)
              setCreateOpen(true)
            }}
            onCompleteBlueprint={(packageId, draft) => {
              applyTemplate.mutate({
                packageId,
                contents: {
                  budgetPurposes: draft.budgetPurposes,
                  providerServices: draft.providerServices,
                  deliverables: draft.deliverables,
                  tasks: draft.tasks,
                },
              })
              setTemplatesOpen(false)
            }}
            onSelectBlueprint={(draft) => {
              setTemplatesOpen(false)
              setPackageDraft(draft)
              setCreateOpen(true)
            }}
            onOpenChange={setTemplatesOpen}
          />

          {eventId ? (
            <CreateDeliveryPackageDialog
              eventId={eventId}
              initialDraft={packageDraft}
              open={createOpen}
              teamMembers={teamQuery.data ?? []}
              onOpenChange={(next) => {
                setCreateOpen(next)
                if (!next) setPackageDraft(null)
              }}
            />
          ) : null}
        </section>
      )}
    </DesignShell>
  )
}
