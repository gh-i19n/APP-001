'use client'

import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  useCoordinationControlHandoverMutation,
  useApplyDeliveryPackageTemplateMutation,
  useCoordinationCommercialWorkspace,
} from '../../hooks/use-corporate-plan'
import {
  useEventAuthorization,
  useEventTeamMembers,
  useStageReadiness,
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
      className={cn('mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-2')}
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
              <NumericText>{formatMoney(entry.value, currency)}</NumericText>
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
  const router = useRouter()
  const readiness = useStageReadiness(eventId, 'COORDINATION')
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
  const handover = useCoordinationControlHandoverMutation(eventId)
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
  const readinessChecks =
    readiness.data?.groups.flatMap((group) => group.checks) ?? []
  const coordinationComplete = readiness.data?.status === 'COMPLETE'
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? 'GBP'

  return (
    <DesignShell active='coordination'>
      {() => (
        <section
          className={cn(
            'mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pb-16',
          )}
        >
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
            description='Structure every outcome as a delivery package with one owner, clear scope, commercial authority, provider needs, tasks, and approval evidence.'
            title='Turn the approved Concept into owned delivery'
          />

          {workspaceQuery.isError ? (
            <InlineNotice
              className={cn('mt-6')}
              icon={<Icon name='Warning2' size={16} />}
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
              icon={<Icon name='Danger' size={16} />}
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
          <section className='grid grid-cols-2 gap-4'>
            <CommercialControl
              currency={currency}
              isLoading={workspaceQuery.isLoading}
              position={workspace?.position}
            />
            {activePackages.length ? (
              <section
                className={cn(
                  ' rounded-xl mt-7 bg-primary-subtle p-10 border-border sm:flex flex-col sm:justify-between',
                )}
              >
                <div>
                  <p className={cn('m-0 text-xs font-semibold text-primary')}>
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
                    {coordinationComplete
                      ? 'This approved version is the reference Control uses to identify changes in dates, scope, ownership, and cost.'
                      : 'Check Readiness first. Approval freezes the agreed packages, owners, dates, outputs, services, and budget as an auditable version.'}
                  </p>
                </div>
                {coordinationComplete ? (
                  <MainButton
                    className={cn('w-fit')}
                    href={`/events/${eventId}/control/centre`}
                    icon={<Icon name='ArrowRight2' size={14} />}
                    isLeftIconVisible
                    variant='primary'
                  >
                    Open Control Centre
                  </MainButton>
                ) : (
                  <MainButton
                    className={cn('w-fit')}
                    icon={<Icon name='TickCircle' size={14} />}
                    isDisabled={
                      !canApprovePlan || !workspace?.plan || handover.isPending || !readiness.data?.ready
                    }
                    isLeftIconVisible
                    isLoading={handover.isPending}
                    onClick={() => handover.mutate(undefined, {
                      onSuccess: () => router.push(`/events/${eventId}/control/centre`),
                    })}
                    variant='primary'
                  >
                    {handover.isPending
                      ? 'Moving to Control…'
                      : 'Approve plan and move to Control'}
                  </MainButton>
                )}
                {!coordinationComplete && !readiness.data?.ready ? (
                  <MainButton href={`/events/${eventId}/coordination/readiness`} variant='link'>
                    <Icon name='TaskSquare' size={14} />
                    Resolve readiness requirements
                  </MainButton>
                ) : null}
              </section>
            ) : null}
          </section>

          <section className={cn('mt-10')}>
            <div
              className={cn('flex flex-wrap items-end justify-between gap-3')}
            >
              <div>
                <h2
                  className={cn(
                    'm-0 text-xl font-semibold tracking-tight text-foreground',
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
            {!workspaceQuery.isError ? (
              <DeliveryPackageBoard
                eventId={eventId}
                initialPackageId={searchParams.get('packageId')}
                isLoading={workspaceQuery.isLoading}
                packages={activePackages}
                readinessChecks={readinessChecks}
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
