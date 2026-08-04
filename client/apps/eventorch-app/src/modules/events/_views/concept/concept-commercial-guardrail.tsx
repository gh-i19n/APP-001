'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import { ConfirmDialog } from '@eventorch/ui/components/confirm-dialog'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { Input } from '@eventorch/ui/components/input'
import { Label } from '@eventorch/ui/components/label'
import { Textarea } from '@eventorch/ui/components/textarea'
import { useEffect, useState } from 'react'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import { feedback } from '@/lib/tools/feedback'
import {
  useConfirmCommercialGuardrailMutation,
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
  useSaveCommercialGuardrailMutation,
} from '../../hooks/use-corporate-plan'
import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from './approval-pipeline-step'

interface ConceptCommercialGuardrailProps {
  readonly eventId: string
  readonly stepNumber: number
  readonly state: ApprovalStepState
}

/** Formats the confirmed target or ceiling for the compact stage summary. */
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

/** Last-resort currency when neither the event profile nor a saved guardrail names one. */
const FALLBACK_CURRENCY = 'GBP'

/**
 * Replaces the detailed Concept estimate with the client commercial boundary:
 * target, maximum authority, and the assumptions attached to that authority.
 *
 * Currency and working target are *derived*, not entered here — they are event
 * profile facts (`planningCurrency` / `planningBudget`, set at event creation
 * or extracted from the brief), so re-typing them on this step would create a
 * second, silently divergent copy of the same number. This step only owns what
 * is genuinely new: the approved maximum ceiling and the assumptions attached
 * to it. To change the target or currency, edit the event profile on the Brief
 * page. A confirmed guardrail is an immutable record and keeps rendering the
 * values it was confirmed with, even if the profile is edited afterwards.
 */
export function ConceptCommercialGuardrail({
  eventId,
  stepNumber,
  state,
}: ConceptCommercialGuardrailProps) {
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId)
  const authorization = useEventAuthorization(eventId)
  const canEditConcept = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    'EDIT_CONCEPT',
  )
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const save = useSaveCommercialGuardrailMutation(eventId)
  const confirm = useConfirmCommercialGuardrailMutation(eventId)
  const guardrail = workspaceQuery.data?.guardrail
  const overview = snapshotQuery.data?.overview
  const [ceiling, setCeiling] = useState('')
  const [assumptions, setAssumptions] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  // The event profile wins over a previously-saved guardrail so that editing
  // the profile propagates here; the saved guardrail is only a fallback for
  // events whose profile never captured a budget or currency.
  const currency =
    overview?.planningCurrency ?? guardrail?.currency ?? FALLBACK_CURRENCY
  const targetAmount =
    overview?.planningBudget ?? guardrail?.targetAmount ?? null

  /** Hydrates the editable draft from the current server guardrail. */
  useEffect(() => {
    if (!guardrail) return
    setCeiling(String(guardrail.ceilingAmount))
    setAssumptions(guardrail.assumptions ?? '')
  }, [guardrail])

  /**
   * Saves the boundary without confirming it, so a half-finished estimate
   * survives navigating away. This is now an explicit "keep working on it"
   * escape hatch, not a step the planner has to complete before confirming.
   */
  function saveDraft() {
    save.mutate(
      {
        currency,
        targetAmount: targetAmount ?? undefined,
        ceilingAmount: Number(ceiling),
        assumptions: assumptions || undefined,
      },
      {
        onSuccess: () =>
          feedback.success(
            'Budget estimate saved',
            'Come back and confirm it when the ceiling and assumptions are final.',
          ),
        onError: (requestError) =>
          feedback.error(requestError, 'Unable to save the budget estimate.'),
      },
    )
  }

  /**
   * Confirms the boundary in one action.
   *
   * The backend's confirm endpoint takes no payload — it loads the stored
   * guardrail and flips its status — so whatever is on screen must be
   * persisted first or the confirm fails with "Define the commercial
   * guardrail before confirming it." Rather than exposing that sequencing to
   * the planner as two buttons they must press in the right order, this saves
   * the current values and confirms them as a single journey.
   */
  function confirmBoundary() {
    save.mutate(
      {
        currency,
        targetAmount: targetAmount ?? undefined,
        ceilingAmount: Number(ceiling),
        assumptions: assumptions || undefined,
      },
      {
        onSuccess: () =>
          confirm.mutate(undefined, {
            onSuccess: () => {
              setConfirmOpen(false)
              feedback.success(
                'Budget estimate confirmed',
                'Coordination can now plan within this authority.',
              )
            },
            onError: (requestError) => {
              setConfirmOpen(false)
              feedback.error(
                requestError,
                'Unable to confirm the budget estimate.',
              )
            },
          }),
        onError: (requestError) => {
          setConfirmOpen(false)
          feedback.error(
            requestError,
            'Unable to save the budget estimate before confirming it.',
          )
        },
      },
    )
  }

  const confirmed = guardrail?.status === 'CONFIRMED'
  const ceilingIsValid = Boolean(ceiling) && Number(ceiling) > 0
  // Warn rather than block: a ceiling under the working target is unusual but
  // legitimate (a client may cut the budget), and the planner should see it
  // stated plainly at the point of confirming rather than be stopped.
  const ceilingBelowTarget =
    ceilingIsValid && targetAmount != null && Number(ceiling) < targetAmount
  return (
    <ApprovalPipelineStep
      state={state}
      statusLabel={
        confirmed ? 'Confirmed' : guardrail ? 'Draft' : 'Not started'
      }
      stepNumber={stepNumber}
      subtitle="The client's target and maximum commercial authority. Detailed package costing belongs to Coordination."
      title='Budget estimate'
    >
      {confirmed ? (
        <div className='grid gap-3 sm:grid-cols-2'>
          <div className='rounded-lg border border-rule bg-paper-2 p-4'>
            <p className='text-xs text-ink-4'>Working target</p>
            <p className='mt-1 font-serif text-xl font-semibold text-ink'>
              {formatMoney(guardrail.targetAmount, guardrail.currency)}
            </p>
          </div>
          <div className='rounded-lg border border-rule bg-paper-2 p-4'>
            <p className='text-xs text-ink-4'>Approved ceiling</p>
            <p className='mt-1 font-serif text-xl font-semibold text-ink'>
              {formatMoney(guardrail.ceilingAmount, guardrail.currency)}
            </p>
          </div>
          {guardrail.assumptions ? (
            <p className='text-sm leading-relaxed text-ink-4 sm:col-span-2'>
              {guardrail.assumptions}
            </p>
          ) : null}
        </div>
      ) : (
        <div className='grid gap-4 sm:grid-cols-2'>
          {/* Derived from the event profile — shown as facts, not fields, so
              there is only ever one place these two numbers are set. */}
          <div className='rounded-lg border border-rule bg-paper-2 p-3'>
            <p className='text-xs text-ink-4'>Currency</p>
            <p className='mt-1 text-sm font-semibold text-ink'>{currency}</p>
          </div>
          <div className='rounded-lg border border-rule bg-paper-2 p-3'>
            <p className='text-xs text-ink-4'>Working target</p>
            <p className='mt-1 text-sm font-semibold text-ink'>
              {targetAmount == null
                ? 'Not set in the event profile'
                : formatMoney(targetAmount, currency)}
            </p>
          </div>
          <p className='text-xs text-ink-4 sm:col-span-2'>
            Currency and working target come from the event profile. Edit them
            on the Brief page.
          </p>
          <div className='space-y-2 sm:col-span-2'>
            <Label htmlFor='guardrail-ceiling'>Approved maximum ceiling</Label>
            <Input
              id='guardrail-ceiling'
              disabled={!canEditConcept}
              min='0'
              type='number'
              value={ceiling}
              onChange={(event) => setCeiling(event.target.value)}
            />
          </div>
          <div className='space-y-2 sm:col-span-2'>
            <Label htmlFor='guardrail-assumptions'>
              Commercial assumptions
            </Label>
            <Textarea
              id='guardrail-assumptions'
              disabled={!canEditConcept}
              placeholder='State what the ceiling includes, excludes, and who controls taxes, client-direct purchases, or sponsored value.'
              value={assumptions}
              onChange={(event) => setAssumptions(event.target.value)}
            />
          </div>
          <div className='sm:col-span-2'>
            {/*
             * The ceiling is the only required input, so the primary action is
             * enabled as soon as it is valid — the planner no longer has to
             * save a draft first to unlock confirming. "Save for later" stays
             * as a secondary escape hatch for a half-finished estimate.
             */}
            <div className='flex flex-wrap items-center justify-end gap-2'>
              <MainButton
                disabled={
                  !canEditConcept ||
                  save.isPending ||
                  confirm.isPending ||
                  !ceilingIsValid
                }
                variant='outline'
                onClick={saveDraft}
              >
                {save.isPending && !confirmOpen ? 'Saving…' : 'Save for later'}
              </MainButton>
              <MainButton
                disabled={
                  !canEditConcept ||
                  save.isPending ||
                  confirm.isPending ||
                  !ceilingIsValid
                }
                onClick={() => setConfirmOpen(true)}
              >
                Confirm budget estimate
              </MainButton>
            </div>
            {!ceilingIsValid ? (
              <p className='m-0 mt-2 text-right text-xs text-ink-4'>
                Enter an approved maximum ceiling to continue.
              </p>
            ) : null}
          </div>
        </div>
      )}
      {!canEditConcept && !confirmed ? (
        <p className='mt-3 text-xs text-ink-4'>
          Only Concept governance can save or confirm the budget estimate.
        </p>
      ) : null}
      {/*
       * Confirming writes the immutable Concept baseline that Coordination
       * plans against, so it gets an explicit confirmation showing the exact
       * numbers being committed — the planner sees what they are approving
       * before it becomes a record, not after.
       */}
      <ConfirmDialog
        confirmLabel='Confirm budget estimate'
        description='Coordination will plan delivery packages against this authority. Confirming records it on the Concept baseline.'
        isPending={save.isPending || confirm.isPending}
        onConfirm={confirmBoundary}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        pendingLabel='Confirming…'
        title='Confirm this budget estimate?'
      >
        <div className='grid gap-3 sm:grid-cols-2'>
          <div className='rounded-lg border border-rule bg-paper-2 p-3'>
            <p className='m-0 text-xs text-ink-4'>Working target</p>
            <p className='m-0 mt-1 font-serif text-lg font-semibold text-ink'>
              {targetAmount == null
                ? 'Not set'
                : formatMoney(targetAmount, currency)}
            </p>
          </div>
          <div className='rounded-lg border border-rule bg-paper-2 p-3'>
            <p className='m-0 text-xs text-ink-4'>Approved ceiling</p>
            <p className='m-0 mt-1 font-serif text-lg font-semibold text-ink'>
              {ceilingIsValid ? formatMoney(Number(ceiling), currency) : '—'}
            </p>
          </div>
        </div>
        {ceilingBelowTarget ? (
          <InlineNotice
            className='mt-3'
            icon={<Icon name='AlertTriangle' size={14} />}
            title='Ceiling is below the working target'
            tone='warn'
          >
            The approved maximum is lower than the target from the event
            profile. Confirm only if the client has reduced the budget.
          </InlineNotice>
        ) : null}
        {!assumptions.trim() ? (
          <InlineNotice
            className='mt-3'
            icon={<Icon name='Info' size={14} />}
            title='No commercial assumptions recorded'
            tone='info'
          >
            Assumptions are what you point back to when scope is disputed later.
            You can still confirm without them.
          </InlineNotice>
        ) : null}
      </ConfirmDialog>
    </ApprovalPipelineStep>
  )
}
