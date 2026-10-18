'use client'

import { Field, FieldLabel } from "@eventorch/ui/components/field";

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Input } from '@eventorch/ui/components/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import { Textarea } from '@eventorch/ui/components/textarea'
import { MainButton } from '@eventorch/ui/lib/button'
import { DatePicker } from '@eventorch/ui/lib/inputs'
import { cn } from '@eventorch/ui/lib/utils'
import { formatViewerCalendarDate } from '@eventorch/ui/lib/utils/date-time'
import { useViewerDateTimeContext } from '@eventorch/ui/lib/utils/viewer-time-provider'
import { useState } from 'react'
import { feedback } from '@/lib/tools/feedback'
import {
  useAssignPackageDecisionOwnerMutation,
  useAssignPackageDependencyOwnerMutation,
  useCreatePackageDecisionMutation,
  useResolvePackageDecisionMutation,
  useSetPackageDependencyStatusMutation,
} from '../../hooks/use-corporate-plan'
import type {
  DeliveryPackage,
  PackageDecision,
} from '../../types/coordination-commercial'
import type { PackageMemberOption } from './package-team-options'

type DecisionDialogState =
  | { readonly kind: 'create' }
  | { readonly kind: 'decide'; readonly decision: PackageDecision }
  | { readonly kind: 'waive'; readonly decision: PackageDecision }
  | null

interface PackageDecisionsDependenciesPanelProps {
  readonly eventId: string
  readonly deliveryPackage: DeliveryPackage
  readonly canManagePackage: boolean
  readonly canManageDependencies: boolean
  readonly coordinators: readonly PackageMemberOption[]
  readonly ownerNameById: ReadonlyMap<string, string>
  readonly packageNameById: ReadonlyMap<string, string>
  readonly showDependencies?: boolean
}

/** Formats an ISO date for compact planner-facing responsibility rows. */
function formatDate(value: string, viewerTime: ReturnType<typeof useViewerDateTimeContext>): string {
  return formatViewerCalendarDate(value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }, viewerTime) ?? '\u2014'
}

/**
 * Presents the package's open choices and sequencing obligations together.
 * Decisions are resolved here; dependency structure remains governed by the
 * canonical graph, while enabling-package responsibility can be reassigned.
 */
export function PackageDecisionsDependenciesPanel({
  eventId,
  deliveryPackage,
  canManagePackage,
  canManageDependencies,
  coordinators,
  ownerNameById,
  packageNameById,
  showDependencies = true,
}: PackageDecisionsDependenciesPanelProps) {
  const viewerTime = useViewerDateTimeContext()
  const createDecision = useCreatePackageDecisionMutation(eventId)
  const assignDecisionOwner = useAssignPackageDecisionOwnerMutation(eventId)
  const resolveDecision = useResolvePackageDecisionMutation(eventId)
  const assignDependencyOwner = useAssignPackageDependencyOwnerMutation(eventId)
  const setDependencyStatus = useSetPackageDependencyStatusMutation(eventId)
  const [dialog, setDialog] = useState<DecisionDialogState>(null)
  const [title, setTitle] = useState('')
  const [context, setContext] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [resolution, setResolution] = useState('')
  const openDecisions = deliveryPackage.decisions.filter(
    (decision) => decision.status === 'OPEN',
  )
  const overdueDecisions = openDecisions.filter(
    (decision) => decision.overdue === true,
  )

  /** Opens a clean create journey without carrying fields from an earlier attempt. */
  function openCreate() {
    setTitle('')
    setContext('')
    setOwnerId('')
    setDueDate('')
    setDialog({ kind: 'create' })
  }

  /** Opens the terminal decision or waiver step with an empty explanation. */
  function openResolution(
    kind: 'decide' | 'waive',
    decision: PackageDecision,
  ) {
    setResolution('')
    setDialog({ kind, decision })
  }

  /** Creates the decision and only dismisses the journey after server success. */
  async function submitCreate() {
    try {
      await createDecision.mutateAsync({
        packageId: deliveryPackage.id,
        title: title.trim(),
        context: context.trim() || undefined,
        ownerPackageMemberId: ownerId,
        dueDate,
      })
      setDialog(null)
      feedback.success('Package decision opened')
    } catch (error) {
      feedback.error(error, 'Unable to open this package decision.')
    }
  }

  /** Records a terminal outcome while keeping the dialog open after failure. */
  async function submitResolution() {
    if (!dialog || dialog.kind === 'create') return
    try {
      await resolveDecision.mutateAsync({
        packageId: deliveryPackage.id,
        decisionId: dialog.decision.id,
        action: dialog.kind,
        resolution: resolution.trim(),
      })
      setDialog(null)
      feedback.success(
        dialog.kind === 'decide' ? 'Decision recorded' : 'Decision waived',
      )
    } catch (error) {
      feedback.error(error, 'Unable to resolve this package decision.')
    }
  }

  const mutationPending =
    assignDecisionOwner.isPending ||
    assignDependencyOwner.isPending ||
    setDependencyStatus.isPending

  return (
    <section className={cn('space-y-8')}>
      {overdueDecisions.length > 0 ? (
        <InlineNotice
          title={`${overdueDecisions.length} overdue decision${overdueDecisions.length === 1 ? '' : 's'}`}
          tone='danger'
        >
          The named coordinator must record an outcome or explain why the
          decision is no longer needed.
        </InlineNotice>
      ) : null}

      <section>
        <div className={cn('flex items-center justify-between gap-3')}>
          <div>
            <h3 className={cn('m-0 text-sm font-semibold text-foreground')}>
              Package decisions
            </h3>
            <p className={cn('m-0 mt-1 text-xs text-foreground-muted')}>
              Choices the team must make to keep this outcome moving.
            </p>
          </div>
          {canManagePackage ? (
            <MainButton size='sm' variant='primary' onClick={openCreate}>
              Add decision
            </MainButton>
          ) : null}
        </div>

        <div className={cn('mt-3 space-y-2')}>
          {deliveryPackage.decisions.length === 0 ? (
            <InlineNotice title='No package decisions are open' tone='info'>
              Add a decision when progress depends on a named internal choice.
            </InlineNotice>
          ) : (
            deliveryPackage.decisions.map((decision) => {
              const isOpen = decision.status === 'OPEN'
              return (
                <article
                  className={cn('rounded-lg bg-surface-subtle p-4 border border-border')}
                  key={decision.id}
                >
                  <div className={cn('flex items-start justify-between gap-3')}>
                    <div className={cn('min-w-0')}>
                      <h4 className={cn('m-0 text-sm font-medium text-foreground')}>
                        {decision.title}
                      </h4>
                      {decision.context ? (
                        <p className={cn('m-0 mt-1 text-xs leading-relaxed text-foreground-muted')}>
                          {decision.context}
                        </p>
                      ) : null}
                    </div>
                    <span className={cn('shrink-0 text-xs text-foreground-muted')}>
                      {decision.status === 'OPEN'
                        ? `Needed ${formatDate(decision.dueDate, viewerTime)}`
                        : decision.status.toLowerCase()}
                    </span>
                  </div>

                  <div className={cn('mt-3')}>
                    {isOpen && canManagePackage ? (
                      <Select
                        disabled={mutationPending}
                        value={decision.ownerPackageMemberId}
                        onValueChange={(nextOwnerId) =>
                          assignDecisionOwner.mutate(
                            {
                              packageId: deliveryPackage.id,
                              decisionId: decision.id,
                              ownerPackageMemberId: nextOwnerId,
                            },
                            {
                              onError: (error) =>
                                feedback.error(error, 'Unable to reassign this decision.'),
                            },
                          )
                        }
                      >
                        <SelectTrigger className={cn('w-full text-xs')}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {coordinators.map((coordinator) => (
                            <SelectItem
                              key={coordinator.packageMemberId}
                              value={coordinator.packageMemberId}
                            >
                              {coordinator.name} — {coordinator.responsibility}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className={cn('m-0 text-xs text-foreground-muted')}>
                        Owner: {ownerNameById.get(decision.ownerPackageMemberId) ?? 'Former package member'}
                      </p>
                    )}
                  </div>

                  {decision.resolution ? (
                    <InlineNotice className={cn('mt-3')} title='Recorded outcome' tone='success'>
                      {decision.resolution}
                    </InlineNotice>
                  ) : null}

                  {isOpen && canManagePackage ? (
                    <div className={cn('mt-3 flex flex-wrap gap-2')}>
                      <MainButton size='sm' variant='primary' onClick={() => openResolution('decide', decision)}>
                        Record decision
                      </MainButton>
                      <MainButton size='sm' variant='ghost' onClick={() => openResolution('waive', decision)}>
                        Waive
                      </MainButton>
                    </div>
                  ) : null}
                </article>
              )
            })
          )}
        </div>
      </section>

      {showDependencies ? <section>
        <div className={cn('flex items-baseline justify-between gap-3')}>
          <div>
            <h3 className={cn('m-0 text-sm font-semibold text-foreground')}>
              Dependencies
            </h3>
            <p className={cn('m-0 mt-1 text-xs text-foreground-muted')}>
              What this package enables, and what it must wait for.
            </p>
          </div>
          <MainButton
            href={`/events/${eventId}/coordination/master-plan/fullscreen`}
            size='sm'
            variant='outline'
          >
            Open dependency plan
          </MainButton>
        </div>

        <div className={cn('mt-3 space-y-2')}>
          {deliveryPackage.dependencies.length === 0 ? (
            <InlineNotice title='No package dependencies recorded' tone='info'>
              Use the dependency plan to connect this package to another event outcome.
            </InlineNotice>
          ) : (
            deliveryPackage.dependencies.map((dependency) => {
              const outgoing = dependency.predecessorPackageId === deliveryPackage.id
              const otherPackageId = outgoing
                ? dependency.successorPackageId
                : dependency.predecessorPackageId
              return (
                <article className={cn('rounded-lg bg-surface-subtle p-4 border border-border')} key={dependency.id}>
                  <div className={cn('flex items-start justify-between gap-3')}>
                    <div>
                      <p className={cn('m-0 text-sm font-medium text-foreground')}>
                        {outgoing ? 'Enables' : 'Waiting for'}{' '}
                        {packageNameById.get(otherPackageId) ?? 'another package'}
                      </p>
                      <p className={cn('m-0 mt-1 text-xs text-foreground-muted')}>
                        {dependency.reason ?? 'No dependency condition was recorded.'}
                      </p>
                    </div>
                    <span className={cn('shrink-0 text-xs text-foreground-muted')}>
                      {dependency.status.toLowerCase()}
                    </span>
                  </div>

                  <div className={cn('mt-3')}>
                    {outgoing && dependency.status === 'ACTIVE' && canManagePackage ? (
                      <Select
                        disabled={mutationPending}
                        value={dependency.ownerPackageMemberId ?? undefined}
                        onValueChange={(nextOwnerId) =>
                          assignDependencyOwner.mutate(
                            {
                              packageId: deliveryPackage.id,
                              dependencyId: dependency.id,
                              ownerPackageMemberId: nextOwnerId,
                            },
                            {
                              onError: (error) => feedback.error(
                                error,
                                'Unable to reassign dependency follow-through.',
                              ),
                            },
                          )
                        }
                      >
                        <SelectTrigger className={cn('w-full text-xs')}>
                          <SelectValue placeholder='Choose follow-through owner' />
                        </SelectTrigger>
                        <SelectContent>
                          {coordinators.map((coordinator) => (
                            <SelectItem key={coordinator.packageMemberId} value={coordinator.packageMemberId}>
                              {coordinator.name} — {coordinator.responsibility}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className={cn('m-0 text-xs text-foreground-muted')}>
                        Follow-through: {dependency.ownerPackageMemberId
                          ? ownerNameById.get(dependency.ownerPackageMemberId) ?? 'Enabling service coordinator'
                          : 'Not assigned'}
                      </p>
                    )}
                  </div>

                  {dependency.status === 'ACTIVE' && canManageDependencies ? (
                    <div className={cn('mt-3 flex justify-end')}>
                      <MainButton
                        isDisabled={setDependencyStatus.isPending || !dependency.ownerPackageMemberId}
                        size='sm'
                        variant='outline'
                        onClick={() =>
                          setDependencyStatus.mutate(
                            { dependencyId: dependency.id, status: 'SATISFIED' },
                            {
                              onError: (error) => feedback.error(
                                error,
                                'Unable to satisfy this dependency.',
                              ),
                            },
                          )
                        }
                      >
                        Mark satisfied
                      </MainButton>
                    </div>
                  ) : null}
                </article>
              )
            })
          )}
        </div>
      </section> : null}

      <AppDialog
        className={cn('sm:max-w-lg')}
        footer={
          <div className={cn('flex justify-end gap-2')}>
            <MainButton variant='ghost' onClick={() => setDialog(null)}>
              Cancel
            </MainButton>
            <MainButton
              isDisabled={
                dialog?.kind === 'create'
                  ? !title.trim() || !ownerId || !dueDate || createDecision.isPending
                  : !resolution.trim() || resolveDecision.isPending
              }
              isLoading={createDecision.isPending || resolveDecision.isPending}
              onClick={() => void (dialog?.kind === 'create' ? submitCreate() : submitResolution())}
            >
              {dialog?.kind === 'create'
                ? 'Open decision'
                : dialog?.kind === 'decide'
                  ? 'Record outcome'
                  : 'Waive decision'}
            </MainButton>
          </div>
        }
        open={dialog !== null}
        title={
          dialog?.kind === 'create'
            ? 'Add package decision'
            : dialog?.kind === 'decide'
              ? 'Record decision outcome'
              : 'Waive package decision'
        }
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDialog(null)
        }}
      >
        {dialog?.kind === 'create' ? (
          <div className={cn('space-y-4')}>
            <Field className={cn('')}>
              <FieldLabel htmlFor='package-decision-title'>Decision needed</FieldLabel>
              <Input id='package-decision-title' value={title} onChange={(event) => setTitle(event.target.value)} />
            </Field>
            <Field className={cn('')}>
              <FieldLabel htmlFor='package-decision-context'>Why it matters</FieldLabel>
              <Textarea id='package-decision-context' value={context} onChange={(event) => setContext(event.target.value)} />
            </Field>
            <Field className={cn('')}>
              <FieldLabel>Decision owner</FieldLabel>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger className={cn('w-full')}>
                  <SelectValue placeholder='Choose service coordinator' />
                </SelectTrigger>
                <SelectContent>
                  {coordinators.map((coordinator) => (
                    <SelectItem key={coordinator.packageMemberId} value={coordinator.packageMemberId}>
                      {coordinator.name} — {coordinator.responsibility}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className={cn('')}>
              <FieldLabel>Needed by</FieldLabel>
              <DatePicker onChange={setDueDate} placeholder='Select date' value={dueDate} />
            </Field>
          </div>
        ) : dialog ? (
          <div className={cn('space-y-3')}>
            <InlineNotice title={dialog.decision.title} tone='info'>
              {dialog.kind === 'decide'
                ? 'Record the choice the package team will now follow.'
                : 'Explain why this choice is no longer required.'}
            </InlineNotice>
            <Field className={cn('')}>
              <FieldLabel htmlFor='package-decision-resolution'>
                {dialog.kind === 'decide' ? 'Decision outcome' : 'Waiver reason'}
              </FieldLabel>
              <Textarea
                id='package-decision-resolution'
                value={resolution}
                onChange={(event) => setResolution(event.target.value)}
              />
            </Field>
          </div>
        ) : null}
      </AppDialog>
    </section>
  )
}
