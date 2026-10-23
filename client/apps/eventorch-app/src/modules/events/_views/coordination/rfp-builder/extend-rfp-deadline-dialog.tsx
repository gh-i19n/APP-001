'use client'

import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { MainButton } from '@eventorch/ui/lib/button'
import { DatePicker } from '@eventorch/ui/lib/inputs'
import { useEffect, useState } from 'react'
import type { ProcurementRfp } from '../../../types/procurement'
import { formatEventWindowDate } from '../package-readiness-action'

interface ExtendRfpDeadlineDialogProps {
  readonly open: boolean
  readonly rfp: ProcurementRfp | null
  readonly minimumResponseDate: string | null
  readonly maximumResponseDate: string | null
  readonly pending: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onSubmit: (responseDeadline: string) => void
}

/** Resolves an unanswered RFP without throwing away its shortlist or audit trail. */
export function ExtendRfpDeadlineDialog({
  open,
  rfp,
  minimumResponseDate,
  maximumResponseDate,
  pending,
  onOpenChange,
  onSubmit,
}: ExtendRfpDeadlineDialogProps) {
  const [responseDeadline, setResponseDeadline] = useState('')
  const deadlineOutsideReadinessWindow = Boolean(
    responseDeadline &&
      (!minimumResponseDate ||
        !maximumResponseDate ||
        responseDeadline < minimumResponseDate ||
        responseDeadline > maximumResponseDate),
  )

  useEffect(() => {
    if (open) setResponseDeadline('')
  }, [open, rfp?.id])

  return (
    <AppDialog
      footer={
        <div className='flex justify-end gap-2'>
          <MainButton onClick={() => onOpenChange(false)} variant='ghost'>
            Cancel
          </MainButton>
          <MainButton
            isDisabled={
              !responseDeadline ||
              pending ||
              !minimumResponseDate ||
              !maximumResponseDate ||
              deadlineOutsideReadinessWindow
            }
            isLoading={pending}
            onClick={() => onSubmit(responseDeadline)}
          >
            Extend deadline
          </MainButton>
        </div>
      }
      open={open}
      title='Extend supplier response deadline'
      onOpenChange={onOpenChange}
    >
      <Field>
        <p className='m-0 text-sm text-foreground-muted'>
          No proposal was received before the previous deadline. Keep the
          existing shortlist and set a new date for responses.
        </p>
        <FieldLabel>New response deadline</FieldLabel>
        <DatePicker
          disabled={!minimumResponseDate || !maximumResponseDate}
          maxDate={maximumResponseDate ?? undefined}
          minDate={minimumResponseDate ?? undefined}
          placeholder='Select a new response deadline'
          value={responseDeadline}
          onChange={setResponseDeadline}
        />
        {!minimumResponseDate || !maximumResponseDate ? (
          <InlineNotice title='Set the service readiness window first' tone='warning'>
            Supplier responses must arrive before the service is ready and
            within the package readiness window.
          </InlineNotice>
        ) : deadlineOutsideReadinessWindow ? (
          <InlineNotice title='Deadline is outside the readiness window' tone='warning'>
            {`Choose a response deadline from ${formatEventWindowDate(minimumResponseDate)} through ${formatEventWindowDate(maximumResponseDate)}.`}
          </InlineNotice>
        ) : null}
      </Field>
    </AppDialog>
  )
}
