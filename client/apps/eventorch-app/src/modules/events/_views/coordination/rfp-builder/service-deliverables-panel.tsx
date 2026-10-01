'use client'

import { MainButton } from '@eventorch/ui/lib/button'
import { cn } from '@eventorch/ui/lib/utils'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import type { ReactNode } from 'react'
import type {
  PackageDeliverable,
  PackageDeliverableStatus,
} from '../../../types/coordination-commercial'
import {
  DELIVERABLE_STATUS_LABELS,
  DELIVERABLE_TIMING_LABELS,
  plannerLabel,
} from '../planner-language'
import type { PackageMemberOption } from '../package-team-options'

/** Turns an ISO date into a short human month/day/year, or null if absent. */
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

/**
 * Renders the human-friendly countdown to a submitted deliverable's automatic
 * acceptance. Returns null when there is nothing to count down to (not
 * submitted, or deemed-acceptance is off). "Today"/"tomorrow" read more
 * naturally than "in 0 days"; a past deadline reads as imminent because the
 * daily sweep has not run yet.
 */
function deemedCountdown(iso: string | null): string | null {
  if (!iso) return null
  const deadline = new Date(iso)
  if (Number.isNaN(deadline.getTime())) return null
  const msPerDay = 1000 * 60 * 60 * 24
  const days = Math.ceil((deadline.getTime() - Date.now()) / msPerDay)
  if (days <= 0) return 'Auto-accepts today'
  if (days === 1) return 'Auto-accepts tomorrow'
  return `Auto-accepts in ${days} days`
}

// One restrained text colour per deliverable state — no pills. Approved work
// reads success; changes-requested reads warning; work that is ready for the
// planner's review reads primary; everything still in progress stays quiet.
const STATUS_TONE: Record<PackageDeliverableStatus, string> = {
  ACCEPTED: 'text-success',
  CHANGES_REQUIRED: 'text-warning',
  SUBMITTED: 'text-primary',
  IN_PROGRESS: 'text-foreground-muted',
  DEFINED: 'text-foreground-muted',
  WAIVED: 'text-foreground-muted',
}

interface DeliverableWorkflowActionsProps {
  readonly canStartWork: boolean
  readonly canSubmit: boolean
  readonly canDecide: boolean
  readonly canWaive: boolean
  readonly deliverable: PackageDeliverable
  readonly pending: boolean
  readonly onStartWork?: (deliverable: PackageDeliverable) => void
  readonly onSubmit: (deliverable: PackageDeliverable) => void
  readonly onAccept: (deliverable: PackageDeliverable) => void
  readonly onRequestChanges: (deliverable: PackageDeliverable) => void
  readonly onWaive: (deliverable: PackageDeliverable) => void
}

function DeliverableWorkflowActions({
  canStartWork,
  canSubmit,
  canDecide,
  canWaive,
  deliverable,
  pending,
  onStartWork,
  onSubmit,
  onAccept,
  onRequestChanges,
  onWaive: waiveDeliverable,
}: DeliverableWorkflowActionsProps) {
  if (!canStartWork && !canSubmit && !canDecide && !canWaive) return null

  return (
    <div className={cn('mt-6 flex flex-wrap justify-end gap-2')}>
      {canStartWork ? (
        <MainButton
          size='sm'
          variant='secondary'
          isDisabled={pending}
          onClick={() => onStartWork?.(deliverable)}
        >
          {deliverable.status === 'CHANGES_REQUIRED'
            ? 'Resume work'
            : 'Start work'}
        </MainButton>
      ) : null}
      {canSubmit ? (
        <MainButton
          size='sm'
          variant='secondary'
          isDisabled={pending}
          onClick={() => onSubmit(deliverable)}
        >
          Mark submitted
        </MainButton>
      ) : null}
      {canDecide ? (
        <MainButton
          size='sm'
          variant='primary'
          isDisabled={pending}
          onClick={() => onAccept(deliverable)}
        >
          Accept output
        </MainButton>
      ) : null}
      {canDecide ? (
        <MainButton
          size='sm'
          variant='ghost'
          isDisabled={pending}
          onClick={() => onRequestChanges(deliverable)}
        >
          Request changes
        </MainButton>
      ) : null}
      {canWaive ? (
        <MainButton
          size='sm'
          variant='ghost'
          isDisabled={pending}
          onClick={() => waiveDeliverable(deliverable)}
        >
          Waive
        </MainButton>
      ) : null}
    </div>
  )
}

interface DeliverableOwnerProps {
  readonly deliverable: PackageDeliverable
  readonly canManageDelivery: boolean
  readonly isTerminal: boolean
  readonly pending: boolean
  readonly ownerOptions: readonly PackageMemberOption[]
  readonly ownerNameById?: ReadonlyMap<string, string>
  readonly onAssignOwner?: (
    deliverable: PackageDeliverable,
    ownerPackageMemberId: string,
  ) => void
}

function DeliverableOwner({
  deliverable,
  canManageDelivery,
  isTerminal,
  pending,
  ownerOptions,
  ownerNameById,
  onAssignOwner,
}: DeliverableOwnerProps) {
  if (canManageDelivery && !isTerminal && onAssignOwner) {
    return (
      <Select
        disabled={pending}
        value={deliverable.ownerPackageMemberId ?? undefined}
        onValueChange={(value) => onAssignOwner(deliverable, value)}
      >
        <SelectTrigger
          size='sm'
          className={cn('w-full text-xs sm:w-auto sm:min-w-52')}
        >
          <SelectValue placeholder='Choose output owner' />
        </SelectTrigger>
        <SelectContent>
          {ownerOptions.map((owner) => (
            <SelectItem
              key={owner.packageMemberId}
              value={owner.packageMemberId}
            >
              {owner.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs text-foreground-muted',
      )}
    >
      <Icon name='Profile' size={14} />
      Owner:{' '}
      {deliverable.ownerPackageMemberId
        ? (ownerNameById?.get(deliverable.ownerPackageMemberId) ??
          'Former package member')
        : 'Not assigned'}
    </span>
  )
}

interface DeliverableMenuProps {
  readonly canEdit: boolean
  readonly canRemove: boolean
  readonly deliverable: PackageDeliverable
  readonly onEdit?: (deliverable: PackageDeliverable) => void
  readonly onRemove?: (deliverable: PackageDeliverable) => void
}

function DeliverableMenu({
  canEdit,
  canRemove,
  deliverable,
  onEdit,
  onRemove,
}: DeliverableMenuProps) {
  if (!canEdit && !canRemove) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <MainButton
          aria-label={`Actions for ${deliverable.name}`}
          title={`Actions for ${deliverable.name}`}
          size='icon'
          variant='ghost'
          className='size-7'
        >
          <Icon name='MoreHorizontal' size={14} />
        </MainButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='p-0'>
        <DropdownMenuGroup>
          {canEdit ? (
            <DropdownMenuItem
              className='text-xs'
              onSelect={() => onEdit?.(deliverable)}
            >
              <Icon name='Edit' className='size-3' />
              Edit deliverable
            </DropdownMenuItem>
          ) : null}
          {canRemove ? (
            <DropdownMenuItem
              className='text-xs text-danger focus:text-danger'
              onSelect={() => onRemove?.(deliverable)}
            >
              <Icon name='Trash' className='size-3' />
              Remove draft deliverable
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export interface ServiceDeliverablesPanelProps {
  /** This service's deliverables (already filtered to the engagement). */
  readonly deliverables: readonly PackageDeliverable[]
  /**
   * Optional heading for the section. Defaults to "Deliverables" (the Service
   * Workspace's single-service view); the package workspace passes "Expected
   * deliverables" because there it spans every service in the package.
   */
  readonly heading?: string
  /**
   * When the list spans more than one service (the package view), pass a map
   * from engagement id → name so each row can name the service it belongs to.
   * Omit it in the single-service view, where the owning service is already the
   * page. A row with no engagement uses the package's event timeline end date.
   */
  readonly engagementNameById?: ReadonlyMap<string, string>
  /** Optional action rendered in the section header, e.g. "Add deliverable". */
  readonly headerAction?: ReactNode
  /** Can the viewer reassign unfinished outputs? Backed by MANAGE_ASSIGNED_DELIVERY. */
  readonly canManageDelivery: boolean
  /**
   * Can the viewer make acceptance decisions (accept / request changes /
   * waive)? Backed by ACCEPT_PACKAGE_OUTPUT.
   */
  readonly canAcceptOutputs: boolean
  /** Package membership belonging to the signed-in user, used for owner-only submission. */
  readonly currentPackageMemberId?: string | null
  /** Active package members who may prepare an unfinished output. */
  readonly ownerOptions?: readonly PackageMemberOption[]
  /** Resolves membership identity to the person's display name. */
  readonly ownerNameById?: ReadonlyMap<string, string>
  /** Moves preparation responsibility without changing deliverable state. */
  readonly onAssignOwner?: (
    deliverable: PackageDeliverable,
    ownerPackageMemberId: string,
  ) => void
  /** Marks the provider's output as handed over for review. */
  readonly onSubmit: (deliverable: PackageDeliverable) => void
  /** Starts or resumes preparation for the assigned owner. */
  readonly onStartWork?: (deliverable: PackageDeliverable) => void
  /** Signs the output off against its acceptance criteria. */
  readonly onAccept: (deliverable: PackageDeliverable) => void
  /** Opens the reason-capturing "request changes" flow (owned by the caller). */
  readonly onRequestChanges: (deliverable: PackageDeliverable) => void
  /** Opens the reason-capturing "waive" flow (owned by the caller). */
  readonly onWaive: (deliverable: PackageDeliverable) => void
  /** Opens the definition editor for an unfinished deliverable. */
  readonly onEdit?: (deliverable: PackageDeliverable) => void
  /** Removes an unstarted deliverable from the editable package. */
  readonly onRemove?: (deliverable: PackageDeliverable) => void
  /** True while any deliverable mutation is in flight, to disable the row's actions. */
  readonly pending: boolean
}

/**
 * The "what this service must produce" list, now actionable (Slice 2). The
 * overview card keeps only the facts needed to identify, hand over, and review
 * an output. Secondary policy and narrative detail stays in the deliverable's
 * destination view rather than competing with the next action here.
 *
 * The panel stays a pure projection: it raises intent through `on*` callbacks
 * and never owns a mutation or a dialog, so both the Service Workspace and the
 * package workspace can reuse it with their own page-level state.
 */
export function ServiceDeliverablesPanel({
  deliverables,
  heading = 'Deliverables',
  engagementNameById,
  headerAction,
  canManageDelivery,
  canAcceptOutputs,
  currentPackageMemberId = null,
  ownerOptions = [],
  ownerNameById,
  onAssignOwner,
  onSubmit,
  onStartWork,
  onAccept,
  onRequestChanges,
  onWaive,
  onEdit,
  onRemove,
  pending,
}: ServiceDeliverablesPanelProps) {
  return (
    <section>
      <div className={cn('flex flex-wrap items-center justify-between gap-3')}>
        <h3 className={cn('m-0 text-sm font-semibold text-foreground')}>
          {heading}
        </h3>
        <div className={cn('flex flex-wrap items-center gap-2')}>
          {headerAction ?? (
            <span className={cn('text-xs text-foreground-muted')}>
              {`${deliverables.length} defined`}
            </span>
          )}
        </div>
      </div>

      {deliverables.length === 0 ? (
        <p
          className={cn(
            'mt-1 max-w-2xl text-sm font-light text-foreground-muted',
          )}
        >
          No deliverables have been defined for this service yet. Deliverables
          set out exactly what the provider must hand over and how it will be
          accepted.
        </p>
      ) : (
        <div className={cn('mt-3 grid gap-3 md:grid-cols-2')}>
          {deliverables.map((deliverable) => {
            const due = formatDate(deliverable.dueDate)
            const countdown =
              deliverable.status === 'SUBMITTED'
                ? deemedCountdown(deliverable.deemedDeadline)
                : null
            // Which state transitions the row offers, from the backend's guard:
            // submit from not-yet-submitted; accept/request-changes only once
            // submitted; waive from any non-terminal state.
            const isTerminal =
              deliverable.status === 'ACCEPTED' ||
              deliverable.status === 'WAIVED'
            const canSubmit =
              deliverable.ownerPackageMemberId === currentPackageMemberId &&
              (deliverable.status === 'DEFINED' ||
                deliverable.status === 'IN_PROGRESS' ||
                deliverable.status === 'CHANGES_REQUIRED')
            const canStartWork =
              Boolean(onStartWork) &&
              deliverable.ownerPackageMemberId === currentPackageMemberId &&
              (deliverable.status === 'DEFINED' ||
                deliverable.status === 'CHANGES_REQUIRED')
            const canDecide =
              canAcceptOutputs && deliverable.status === 'SUBMITTED'
            const canWaive = canAcceptOutputs && !isTerminal
            const canEdit =
              Boolean(onEdit) &&
              deliverable.ownerPackageMemberId !== currentPackageMemberId &&
              !isTerminal &&
              deliverable.status !== 'SUBMITTED'
            const canRemove =
              canManageDelivery &&
              deliverable.status === 'DEFINED' &&
              Boolean(onRemove)

            return (
              <div
                className={cn('rounded-xl bg-surface p-4 border border-border')}
                key={deliverable.id}
              >
                <div className={cn('flex items-start justify-between gap-4')}>
                  <div className={cn('flex min-w-0 items-start gap-2')}>
                    <div className={cn('min-w-0')}>
                      <p
                        className={cn(
                          'm-0 min-w-0 text-sm font-semibold text-foreground',
                        )}
                      >
                        {deliverable.name}
                      </p>

                      {engagementNameById ? (
                        <p
                          className={cn(
                            'm-0 mt-1 text-xs text-foreground-muted',
                          )}
                        >
                          {deliverable.serviceEngagementId
                            ? (engagementNameById.get(
                                deliverable.serviceEngagementId,
                              ) ?? 'Unknown service')
                            : DELIVERABLE_TIMING_LABELS[
                                deliverable.timingProfile
                              ]}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className={cn('flex shrink-0 items-center gap-2')}>
                    <span
                      className={cn(
                        'text-xs font-medium',
                        STATUS_TONE[deliverable.status] ??
                          'text-foreground-muted',
                      )}
                    >
                      {plannerLabel(
                        DELIVERABLE_STATUS_LABELS,
                        deliverable.status,
                      )}
                    </span>
                    <DeliverableMenu
                      canEdit={canEdit}
                      canRemove={canRemove}
                      deliverable={deliverable}
                      onEdit={onEdit}
                      onRemove={onRemove}
                    />
                  </div>
                </div>
                <div className='bg-surface-subtle p-4 mt-4 rounded-lg'>
                  <p
                    className={cn('m-0 text-xs font-medium text-foreground')}
                  >
                    Accepted when
                  </p>
                  <p className='m-0 mt-1 text-xs leading-relaxed text-foreground-muted'>
                    {deliverable.acceptanceCriteria}
                  </p>
                </div>

                {countdown ? (
                  <p
                    className={cn('m-0 mt-2 text-xs font-medium text-primary')}
                  >
                    {countdown}
                  </p>
                ) : null}

                <div
                  className={cn(
                    'flex mt-2 flex-wrap items-center justify-between gap-x-4 gap-y-2',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs text-foreground-muted',
                    )}
                  >
                    <Icon name='Calendar' size={14} />
                    {due ? `Due ${due}` : 'No due date'}
                  </span>
                  <DeliverableOwner
                    deliverable={deliverable}
                    canManageDelivery={canManageDelivery}
                    isTerminal={isTerminal}
                    pending={pending}
                    ownerOptions={ownerOptions}
                    ownerNameById={ownerNameById}
                    onAssignOwner={onAssignOwner}
                  />
                </div>

                <DeliverableWorkflowActions
                  canStartWork={canStartWork}
                  canSubmit={canSubmit}
                  canDecide={canDecide}
                  canWaive={canWaive}
                  deliverable={deliverable}
                  pending={pending}
                  onStartWork={onStartWork}
                  onSubmit={onSubmit}
                  onAccept={onAccept}
                  onRequestChanges={onRequestChanges}
                  onWaive={onWaive}
                />
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
