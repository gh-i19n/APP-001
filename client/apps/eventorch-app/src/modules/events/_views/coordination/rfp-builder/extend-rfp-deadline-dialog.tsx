'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { Label } from '@eventorch/ui/components/label'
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
      <div className='space-y-2'>
        <p className='m-0 text-sm text-foreground-muted'>
          No proposal was received before the previous deadline. Keep the
          existing shortlist and set a new date for responses.
        </p>
        <Label>New response deadline</Label>
        <DatePicker
          placeholder='Select a new response deadline'
          value={responseDeadline}
          onChange={setResponseDeadline}
        />
      </div>
    </AppDialog>
  )
}
