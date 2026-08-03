'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@eventorch/ui/components/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@eventorch/ui/components/empty'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { useParams, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  useBaselineCoordinationMutation,
  useApplyDeliveryPackageTemplateMutation,
  useCoordinationCommercialWorkspace,
} from '../../hooks/use-corporate-plan'
import { useEventActivity } from '../../hooks/use-collaboration'
import { useEventTeamMembers } from '../../hooks/use-planner-event'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import { DesignShell } from '../dashboards/shared/design-shell'
import {
  CreateDeliveryPackageDialog,
  type DeliveryPackageDraft,
} from './create-delivery-package-dialog'
import { DeliveryPackageBoard } from './delivery-package-board'
import { DeliveryPackageBlueprintPanel } from './delivery-package-blueprint-panel'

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

/**
 * Master Plan now renders ADR-020's package portfolio rather than generating
 * services from budget categories. Every card is an owned, costed outcome.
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
  const canGovernCoordination = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    'GOVERN_COORDINATION',
  )
  const canApprovePlan = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    'APPROVE_PLAN',
  )
  const baseline = useBaselineCoordinationMutation(eventId)
  const applyTemplate = useApplyDeliveryPackageTemplateMutation(eventId)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [removalNotice, setRemovalNotice] = useState<string | null>(null)
  const [packageDraft, setPackageDraft] = useState<DeliveryPackageDraft | null>(
    null,
  )
  const workspace = workspaceQuery.data
  // Package creation needs both governance authority over Coordination and a
  // confirmed Concept budget guardrail — without a confirmed target/maximum,
  // there is nothing for a package's allocation to be checked against.
  const canCreatePackage =
    canGovernCoordination && Boolean(workspace?.guardrail?.confirmedAt)
  const activePackages =
    workspace?.packages.filter(
      (deliveryPackage) => deliveryPackage.lifecycleStatus !== 'CANCELLED',
    ) ?? []
  const archivedPackages =
    workspace?.packages.filter(
      (deliveryPackage) => deliveryPackage.lifecycleStatus === 'CANCELLED',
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
        <section className='mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14'>
          <div className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
            <div>
              <p className='text-xs font-semibold uppercase tracking-widest text-accent'>
                Coordination
              </p>
              <h1 className='mt-1 font-serif text-3xl font-semibold text-ink'>
                Delivery packages
              </h1>
              <p className='mt-1 max-w-xl text-sm leading-relaxed text-ink-4'>
                Organise each event outcome in one place: its owner, budget,
                required services, tasks, and outputs that need approval.
              </p>
            </div>
            <div className='flex flex-wrap gap-2'>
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
              <MainButton
                icon={<Icon name='Plus' size={14} />}
                isDisabled={!canCreatePackage}
                isLeftIconVisible
                onClick={() => setTemplatesOpen(true)}
              >
                Add delivery package
              </MainButton>
            </div>
          </div>

          {removalNotice ? (
            <div className='mt-5 flex items-center justify-between gap-3 rounded-lg border border-success/40 bg-success/10 px-4 py-3'>
              <p className='text-sm font-medium text-ink'>{removalNotice}</p>
              <MainButton
                size='sm'
                variant='ghost'
                onClick={() => setRemovalNotice(null)}
              >
                Dismiss
              </MainButton>
            </div>
          ) : null}

          {!workspace?.guardrail?.confirmedAt && !workspaceQuery.isLoading ? (
            <Card className='mt-6 border border-warning bg-warning-50'>
              <CardContent>
                <div className='flex items-start gap-3'>
                  <Icon
                    className='mt-0.5 text-warning'
                    name='AlertTriangle'
                    size={18}
                  />
                  <div>
                    <p className='text-sm font-semibold text-ink'>
                      Confirm the event budget first
                    </p>
                    <p className='mt-1 text-sm text-ink-4'>
                      Confirm the client target and maximum budget in Concept
                      before adding delivery packages.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className='mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
            {[
              ['Authorised', workspace?.position?.authorised],
              ['Planned for packages', workspace?.position?.allocated],
              ['Forecast', workspace?.position?.forecast],
              ['Committed', workspace?.position?.committed],
            ].map(([label, value]) => (
              <Card
                className='border border-rule-2 bg-eo-card py-4'
                key={label}
              >
                <CardHeader className='px-4'>
                  <CardTitle className='text-xs font-medium text-ink-4'>
                    {label}
                  </CardTitle>
                </CardHeader>
                <CardContent className='px-4'>
                  <p className='font-serif text-2xl font-semibold text-ink'>
                    {formatMoney(value as number | undefined, currency)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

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

          <DeliveryPackageBoard
            eventId={eventId}
            initialPackageId={searchParams.get('packageId')}
            isLoading={workspaceQuery.isLoading}
            packages={activePackages}
            teamMembers={teamQuery.data ?? []}
            canCreate={canCreatePackage}
            onCreate={() => setTemplatesOpen(true)}
            onPackageRemoved={(action, packageName) => {
              setRemovalNotice(
                action === 'deleted'
                  ? `${packageName} was permanently deleted.`
                  : `${packageName} was cancelled and moved to Archived packages.`,
              )
            }}
          />

          {archivedPackages.length ? (
            <section className='mt-8 border-t border-rule pt-5'>
              <div className='flex items-center justify-between gap-3'>
                <div>
                  <h2 className='text-sm font-semibold text-ink'>
                    Archived packages
                  </h2>
                  <p className='mt-1 text-xs text-ink-4'>
                    Cancelled packages remain recoverable with their complete
                    planning and commercial history.
                  </p>
                </div>
                <MainButton
                  size='sm'
                  variant='outline'
                  onClick={() => setShowArchived((current) => !current)}
                >
                  {showArchived ? 'Hide' : 'Show'} archived (
                  {archivedPackages.length})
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
            <section className='mt-8 flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between'>
              <div>
                <h2 className='text-sm font-semibold text-ink'>
                  {workspace?.plan?.latestBaselineVersion
                    ? `Approved plan version ${workspace.plan.latestBaselineVersion}`
                    : 'Ready to approve the delivery plan?'}
                </h2>
                <p className='mt-1 max-w-2xl text-sm leading-relaxed text-ink-4'>
                  Check Readiness first. Approval saves a permanent version of
                  the packages, owners, dates, deliverables, services, and
                  budget you have agreed.
                </p>
              </div>
              <MainButton
                icon={<Icon name='CheckCircle' size={14} />}
                isDisabled={
                  !canApprovePlan || !workspace?.plan || baseline.isPending
                }
                isLeftIconVisible
                isLoading={baseline.isPending}
                variant='outline'
                onClick={() => baseline.mutate(undefined)}
              >
                {baseline.isPending
                  ? 'Approving plan…'
                  : workspace?.plan?.latestBaselineVersion
                    ? 'Approve updated plan'
                    : 'Approve plan for delivery'}
              </MainButton>
            </section>
          ) : null}

          <section className='mt-8 border-t border-rule pt-5'>
            <div className='flex items-end justify-between gap-3'>
              <div>
                <h2 className='text-sm font-semibold text-ink'>
                  Recent package history
                </h2>
                <p className='mt-1 text-xs text-ink-4'>
                  Lifecycle, cancellation, restoration, and deletion records
                  saved to the event activity trail.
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
            {packageActivity.length ? (
              <ol className='mt-3 divide-y divide-rule rounded-lg border border-rule-2 bg-eo-card'>
                {packageActivity.map((entry) => (
                  <li
                    className='flex items-start gap-3 px-4 py-3'
                    key={entry.id}
                  >
                    <Icon
                      className='mt-0.5 shrink-0 text-accent'
                      name='Clock'
                      size={15}
                    />
                    <div className='min-w-0'>
                      <p className='text-sm text-ink'>{entry.summary}</p>
                      <p className='mt-1 text-xs text-ink-5'>
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(entry.createdAt))}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty className='mt-3 border border-rule-2 bg-eo-card'>
                <EmptyHeader>
                  <EmptyMedia variant='icon'>
                    <Icon name='Clock' size={20} />
                  </EmptyMedia>
                  <EmptyTitle>No package changes yet</EmptyTitle>
                  <EmptyDescription>
                    Scope, budget and vendor changes to delivery packages will
                    be recorded here as the plan evolves.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </section>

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
