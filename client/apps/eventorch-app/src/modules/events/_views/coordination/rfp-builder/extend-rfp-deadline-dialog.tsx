'use client'

import { Field, FieldLabel } from "@eventorch/ui/components/field";

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { MainButton } from '@eventorch/ui/lib/button'
import { DatePicker } from '@eventorch/ui/lib/inputs'
import { useEffect, useState } from 'react'
import type { ProcurementRfp } from '../../../types/procurement'

interface ExtendRfpDeadlineDialogProps {
  readonly open: boolean
  readonly rfp: ProcurementRfp | null
  readonly pending: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onSubmit: (responseDeadline: string) => void
}

/** Resolves an unanswered RFP without throwing away its shortlist or audit trail. */
export function ExtendRfpDeadlineDialog({
  open,
  rfp,
  pending,
  onOpenChange,
  onSubmit,
}: ExtendRfpDeadlineDialogProps) {
  const [responseDeadline, setResponseDeadline] = useState('')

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
            isDisabled={!responseDeadline || pending}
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
          placeholder='Select a new response deadline'
          value={responseDeadline}
          onChange={setResponseDeadline}
        />
      </Field>
    </AppDialog>
  )
}
