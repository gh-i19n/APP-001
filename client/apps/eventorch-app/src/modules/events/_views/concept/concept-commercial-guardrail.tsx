'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert'
import { Input } from '@eventorch/ui/components/input'
import { Label } from '@eventorch/ui/components/label'
import { Textarea } from '@eventorch/ui/components/textarea'
import { useEffect, useState } from 'react'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import { getApiErrorMessage } from '@/lib/tools/api-error-message'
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
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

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

  /** Saves the boundary without confirming it for client approval yet. */
  function saveDraft() {
    setError(null)
    setSuccess(null)
    save.mutate(
      {
        currency,
        targetAmount: targetAmount ?? undefined,
        ceilingAmount: Number(ceiling),
        assumptions: assumptions || undefined,
      },
      {
        onSuccess: () =>
          setSuccess(
            'Commercial guardrail draft saved. Confirm it when the ceiling and assumptions are final.',
          ),
        onError: (requestError) =>
          setError(
            getApiErrorMessage(
              requestError,
              'Unable to save the commercial guardrail.',
            ),
          ),
      },
    )
  }

  /** Confirms the already-saved boundary for the immutable Concept package. */
  function confirmBoundary() {
    setError(null)
    setSuccess(null)
    confirm.mutate(undefined, {
      onSuccess: () =>
        setSuccess(
          'Commercial guardrail confirmed. Coordination can now plan within this authority.',
        ),
      onError: (requestError) =>
        setError(
          getApiErrorMessage(
            requestError,
            'Unable to confirm the commercial guardrail.',
          ),
        ),
    })
  }

  const confirmed = guardrail?.status === 'CONFIRMED'
  return (
    <ApprovalPipelineStep
      state={state}
      statusLabel={
        confirmed ? 'Confirmed' : guardrail ? 'Draft' : 'Not started'
      }
      stepNumber={stepNumber}
      subtitle="The client's target and maximum commercial authority. Detailed package costing belongs to Coordination."
      title='Commercial guardrail'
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
          <div className='flex flex-wrap justify-end gap-2 sm:col-span-2'>
            <MainButton
              disabled={
                !canEditConcept ||
                save.isPending ||
                !ceiling ||
                Number(ceiling) <= 0
              }
              variant='outline'
              onClick={saveDraft}
            >
              {save.isPending ? 'Saving…' : 'Save draft'}
            </MainButton>
            <MainButton
              disabled={
                !canEditConcept ||
                !guardrail ||
                confirm.isPending ||
                save.isPending
              }
              onClick={confirmBoundary}
            >
              {confirm.isPending ? 'Confirming…' : 'Confirm guardrail'}
            </MainButton>
          </div>
        </div>
      )}
      {error ? (
        <Alert className='mt-3 border-danger bg-danger-tint/30 text-danger'>
          <AlertTitle>Guardrail action failed</AlertTitle>
          <AlertDescription className='text-danger'>{error}</AlertDescription>
        </Alert>
      ) : null}
      {success ? (
        <Alert className='mt-3 border-success/30 bg-success-tint text-success'>
          <AlertTitle>Guardrail updated</AlertTitle>
          <AlertDescription className='text-success'>
            {success}
          </AlertDescription>
        </Alert>
      ) : null}
      {!canEditConcept && !confirmed ? (
        <p className='mt-3 text-xs text-ink-4'>
          Only Concept governance can save or confirm the commercial guardrail.
        </p>
      ) : null}
    </ApprovalPipelineStep>
  )
}
