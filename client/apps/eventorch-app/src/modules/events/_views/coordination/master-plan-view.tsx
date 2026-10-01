'use client'

import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageContainer } from '@eventorch/ui/components/page-container'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { feedback } from '@/lib/tools/feedback'
import {
  useApplyDeliveryPackageTemplateMutation,
  useCoordinationCommercialWorkspace,
} from '../../hooks/use-corporate-plan'
import {
  useEventAuthorization,
  useEventTeamMembers,
  usePlannerEventBlueprint,
  useStageReadiness,
} from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import { resolveStageStates, stageStatusFor } from '../../lib/event-navigation'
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
  amount: number,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

interface CommercialControlProps {
  readonly currency: string
  readonly isLoading: boolean
  readonly position?: CommercialPosition | null
  readonly columns?: 'two' | 'four'
}

/** Keeps budget authority and package consumption together as one commercial control. */
function CommercialControl({
  currency,
  isLoading,
  position,
  columns = 'two',
}: CommercialControlProps) {
  const entries: {
    readonly icon: AnyIconName
    readonly label: string
    readonly value: number | null | undefined
  }[] = [
    { icon: 'WalletMoney', label: 'Authorised', value: position?.authorised },
    {
      icon: 'MoneyTime',
      label: 'Available to plan',
      value: position?.availableToAllocate,
    },
    {
      icon: 'Briefcase',
      label: 'Allocated to packages',
      value: position?.allocated,
    },
    { icon: 'DocumentText', label: 'Committed', value: position?.committed },
  ]

  return (
    <section
      aria-label='Commercial control'
      className={cn(
        'mt-7 grid gap-4 sm:grid-cols-2',
        columns === 'four' ? 'lg:grid-cols-4' : 'lg:grid-cols-2',
      )}
    >
      {entries.map((entry) => (
        <dl
          className={cn(
            'flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5',
          )}
          key={entry.label}
        >
          <div className={cn('flex items-center gap-3')}>
            <span
              aria-hidden='true'
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted',
              )}
            >
              <Icon name={entry.icon} size={16} />
            </span>
            <dt className={cn('min-w-0 text-sm text-foreground-muted')}>
              {entry.label}
            </dt>
          </div>
          {isLoading ? (
            <Skeleton className={cn('mt-6 h-6 w-32')} />
          ) : (
            <dd
              className={cn(
                'mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground',
              )}
            >
              {entry.value == null ? (
                <span aria-label='Amount unavailable'>Unavailable</span>
              ) : (
                <NumericText>{formatMoney(entry.value, currency)}</NumericText>
              )}
            </dd>
          )}
        </dl>
      ))}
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
  const readiness = useStageReadiness(eventId, 'COORDINATION')
  const blueprint = usePlannerEventBlueprint(eventId)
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
  const applyTemplate = useApplyDeliveryPackageTemplateMutation(eventId)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [showFinished, setShowFinished] = useState(false)
  const [completedTemplatePackageId, setCompletedTemplatePackageId] = useState<
    string | null
  >(null)
  const [packageDraft, setPackageDraft] = useState<DeliveryPackageDraft | null>(
    null,
  )
  const workspace = workspaceQuery.isError ? undefined : workspaceQuery.data
  const activePackages =
    workspace?.packages.filter(
      (item) =>
        item.lifecycleStatus !== 'CANCELLED' &&
        item.lifecycleStatus !== 'CLOSED',
    ) ?? []
  const finishedPackages =
    workspace?.packages.filter((item) => item.lifecycleStatus === 'CLOSED') ?? []
  const archivedPackages =
    workspace?.packages.filter(
      (item) => item.lifecycleStatus === 'CANCELLED',
    ) ?? []
  const readinessChecks =
    readiness.data?.groups.flatMap((group) => group.checks) ?? []
  const stageStates = blueprint.data?.stageStates
    ? resolveStageStates(blueprint.data.stageStates, blueprint.data.status)
    : null
  const conceptComplete =
    stageStates !== null &&
    stageStatusFor(stageStates, 'concept') === 'COMPLETE'
  const coordinationStatus =
    stageStates === null ? null : stageStatusFor(stageStates, 'coordination')
  const coordinationComplete =
    coordinationStatus === 'COMPLETE' || readiness.data?.status === 'COMPLETE'
  const canCreatePackage =
    conceptComplete &&
    (coordinationStatus === 'IN_PROGRESS' ||
      coordinationStatus === 'READY_FOR_GATE') &&
    !readiness.isError &&
    Boolean(readiness.data) &&
    canGovernCoordination &&
    Boolean(workspace?.guardrail?.confirmedAt)
  const showApprovalBanner = activePackages.length > 0
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? 'GBP'

  return (
    <DesignShell active='coordination'>
      {() => (
        <PageContainer as='section' className={cn('pb-12 pt-8 lg:pb-16')}>
          <PageHeader
            actions={
              <>
                {eventId ? (
                  <MainButton
                    href={`/events/${eventId}/coordination/timeline`}
                    icon={<Icon name='Diagram' size={14} />}
                    isLeftIconVisible
                    variant='primaryOutline'
                  >
                    Timeline & dependencies
                  </MainButton>
                ) : null}
                {activePackages.length && canCreatePackage ? (
                  <MainButton
                    icon={<Icon name='Add' size={14} />}
                    isLeftIconVisible
                    onClick={() => setTemplatesOpen(true)}
                    variant='primary'
                  >
                    Add package
                  </MainButton>
                ) : null}
              </>
            }
            description={
              coordinationComplete
                ? 'This approved package plan is the baseline for Control. Review changes, delivery risks, and supplier progress there.'
                : stageStates !== null && !conceptComplete
                  ? 'Approve the Concept and open Coordination before creating delivery packages.'
                : 'Structure every outcome as a delivery package with one owner, clear scope, commercial authority, provider needs, tasks, and approval evidence.'
            }
            title={
              coordinationComplete
                ? 'Approved delivery plan'
                : stageStates !== null && !conceptComplete
                  ? 'Delivery planning starts after Concept approval'
                : 'Turn the approved Concept into owned delivery'
            }
          />

          {workspaceQuery.isError ? (
            <InlineNotice
              className={cn('mt-6')}
              icon={<Icon name='Warning2' size={16} />}
              title='Master Plan could not be loaded'
              tone='danger'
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

          {readiness.isError || blueprint.isError ? (
            <InlineNotice
              className={cn('mt-6')}
              icon={<Icon name='Warning2' size={16} />}
              title='Planning status is unavailable'
              tone='danger'
            >
              <div
                className={cn(
                  'mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted',
                )}
              >
                <span>
                  Package changes are paused until the current stage can be
                  checked.
                </span>
                <MainButton
                  onClick={() => {
                    void readiness.refetch()
                    void blueprint.refetch()
                  }}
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
              icon={<Icon name='Danger' size={16} />}
              title='Commercial authority is required'
              tone='warning'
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
          <section
            className={cn(
              'grid gap-4',
              showApprovalBanner && 'lg:grid-cols-2',
            )}
          >
            <CommercialControl
              currency={currency}
              isLoading={workspaceQuery.isLoading}
              position={workspace?.position}
              columns={showApprovalBanner ? 'two' : 'four'}
            />
            {showApprovalBanner ? (
              <section
                className={cn(
                  'mt-7 flex flex-col items-center justify-center gap-5 rounded-xl border border-border bg-primary-subtle p-6',
                )}
              >
                <div className={cn('w-full max-w-2xl')}>
                  <p className={cn('m-0 text-xs font-semibold text-primary')}>
                    {coordinationComplete
                      ? 'Delivery baseline'
                      : 'Plan review'}
                  </p>
                  <h2
                    className={cn(
                      'm-0 mt-2 text-xl font-semibold tracking-tight text-foreground',
                    )}
                  >
                    <NumericText>
                      {coordinationComplete
                        ? workspace?.plan?.latestBaselineVersion
                          ? `Approved plan version ${workspace.plan.latestBaselineVersion}`
                          : 'Approved delivery plan'
                        : readiness.isError
                          ? 'Couldn’t load plan checks'
                          : readiness.isLoading || !readiness.data
                            ? 'Checking your delivery plan'
                            : readiness.data.ready
                              ? 'Ready for approval'
                              : 'A few checks still need attention'}
                    </NumericText>
                  </h2>
                  <p className={cn('m-0 mt-2 text-sm font-light')}>
                    {coordinationComplete
                      ? 'This approved plan is the reference for tracking changes to scope, owners, dates, and cost in Control.'
                      : readiness.isError
                        ? 'Open the checklist to review the current plan checks before making an approval decision.'
                        : readiness.isLoading || !readiness.data
                          ? 'We’re checking package owners, dates, deliverables, services, and budget before approval.'
                          : readiness.data.ready
                            ? canApprovePlan
                              ? 'All required checks are complete. Review the checklist, then approve the plan to save its baseline and move the event into Control.'
                              : 'All required checks are complete. An authorized approver can now approve the plan.'
                            : 'Complete the remaining package and budget checks before an approver can approve the plan.'}
                  </p>
                </div>
                <MainButton
                  className={cn('w-fit self-start')}
                  href={
                    coordinationComplete
                      ? `/events/${eventId}/control/centre`
                      : `/events/${eventId}/coordination/readiness`
                  }
                  icon={
                    <Icon
                      name={coordinationComplete ? 'ArrowRight2' : 'TaskSquare'}
                      size={14}
                    />
                  }
                  isLeftIconVisible
                  variant='primary'
                >
                  {coordinationComplete
                    ? 'Open Control Centre'
                    : canApprovePlan
                      ? 'Review checklist'
                      : 'View checklist'}
                </MainButton>
              </section>
            ) : null}
          </section>

          {!workspaceQuery.isError ? (
            <section className={cn('mt-10')}>
            {completedTemplatePackageId && eventId ? (
              <InlineNotice
                className={cn('mb-6')}
                icon={<Icon name='TickCircle' size={16} />}
                title='Package setup completed'
                tone='success'
              >
                <div
                  className={cn(
                    'mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted',
                  )}
                >
                  <span>Missing template records have been added.</span>
                  <MainButton
                    href={`/events/${eventId}/coordination/packages/${completedTemplatePackageId}`}
                    size='sm'
                    variant='outline'
                  >
                    Open package
                  </MainButton>
                </div>
              </InlineNotice>
            ) : null}
            <div
              className={cn('flex flex-wrap items-end justify-between gap-3')}
            >
              <div>
                <h2
                  className={cn(
                    'm-0 text-xl font-semibold tracking-tight text-foreground',
                  )}
                >
                  {coordinationComplete ? 'Approved package plan' : 'Delivery plan'}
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
              {activePackages.length && canCreatePackage ? (
                <MainButton
                  icon={<Icon name='Add' size={14} />}
                  isLeftIconVisible
                  onClick={() => setTemplatesOpen(true)}
                  size='sm'
                  variant='ghost'
                >
                  Add another package
                </MainButton>
              ) : null}
            </div>
            <DeliveryPackageBoard
              eventId={eventId}
              initialPackageId={searchParams.get('packageId')}
              isLoading={workspaceQuery.isLoading}
              packages={activePackages}
              currency={currency}
              readinessChecks={readinessChecks}
              coordinationComplete={coordinationComplete}
              teamMembers={teamQuery.data ?? []}
              canCreate={canCreatePackage}
              emptyDescription={
                !conceptComplete && stageStates !== null
                  ? 'Approve the Concept and open Coordination to start the delivery plan.'
                  : coordinationComplete
                    ? 'There are no active packages in this approved plan. Review finished and archived packages below.'
                    : readiness.isError || blueprint.isError
                      ? 'The current planning status is unavailable. Try again above before adding a package.'
                      : undefined
              }
              onCreate={() => setTemplatesOpen(true)}
            />
            </section>
          ) : null}

          {finishedPackages.length ? (
            <section className={cn('mt-8')}>
              <div className={cn('flex items-center justify-between gap-3')}>
                <h2 className={cn('m-0 text-sm font-semibold text-foreground')}>
                  Finished packages
                </h2>
                <MainButton
                  onClick={() => setShowFinished((current) => !current)}
                  size='sm'
                  variant='outline'
                >
                  <NumericText>
                    {`${showFinished ? 'Hide' : 'Show'} finished (${finishedPackages.length})`}
                  </NumericText>
                </MainButton>
              </div>
              {showFinished ? (
                <DeliveryPackageBoard
                  finished
                  canCreate={false}
                  currency={currency}
                  eventId={eventId}
                  isLoading={false}
                  packages={finishedPackages}
                  teamMembers={teamQuery.data ?? []}
                  onCreate={() => undefined}
                />
              ) : null}
            </section>
          ) : null}

          {archivedPackages.length ? (
            <section className={cn('mt-8')}>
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

          <DeliveryPackageBlueprintPanel
            eventId={eventId ?? ''}
            open={templatesOpen}
            isCompleting={applyTemplate.isPending}
            packages={activePackages}
            onCreateCustom={() => {
              setTemplatesOpen(false)
              setPackageDraft(null)
              setCreateOpen(true)
            }}
            onCompleteBlueprint={(packageId, draft) => {
              applyTemplate.mutate(
                {
                  packageId,
                  contents: {
                    budgetPurposes: draft.budgetPurposes,
                    providerServices: draft.providerServices,
                    deliverables: draft.deliverables,
                    tasks: draft.tasks,
                  },
                },
                {
                  onSuccess: () => {
                    setTemplatesOpen(false)
                    setCompletedTemplatePackageId(packageId)
                  },
                  onError: (error) =>
                    feedback.error(error, 'Unable to complete package setup.'),
                },
              )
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
              currency={currency}
              initialDraft={packageDraft}
              open={createOpen}
              teamMembers={teamQuery.data ?? []}
              teamLoading={teamQuery.isLoading}
              teamError={teamQuery.isError}
              onRetryTeam={() => void teamQuery.refetch()}
              onOpenChange={(next) => {
                setCreateOpen(next)
                if (!next) setPackageDraft(null)
              }}
            />
          ) : null}
        </PageContainer>
      )}
    </DesignShell>
  )
}
