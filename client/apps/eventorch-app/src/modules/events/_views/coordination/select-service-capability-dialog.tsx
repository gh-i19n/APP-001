'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog'
import { useState } from 'react'
import {
  CAPABILITY_LABELS,
  EVENT_CAPABILITIES,
  type EventCapability,
} from '../../types/corporate-planning'

interface SelectServiceCapabilityDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onSelect: (capability: EventCapability) => void
}

/**
 * Asks which capability a new external service reports under, before opening
 * the catalog.
 *
 * The capability is asked for rather than derived because it is the heading the
 * service's money will report under — the same one its budget line carries. It
 * replaces a dialog that picked a workstream: that asked the planner to choose a
 * lane which then had to be mapped to a heading, so the same decision took two
 * steps and could disagree with itself.
 *
 * All seven capabilities are always offered. They are fixed enum headings, so
 * unlike lanes there is no "none exist yet" state to handle.
 */
export function SelectServiceCapabilityDialog({
  open,
  onOpenChange,
  onSelect,
}: SelectServiceCapabilityDialogProps) {
  const [selected, setSelected] = useState<EventCapability | null>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Which capability delivers this?</DialogTitle>
          <DialogDescription>
            The service reports under this heading, and its spend rolls up to
            the same one on the budget.
          </DialogDescription>
        </DialogHeader>

        <div className='grid gap-2 py-2 sm:grid-cols-2'>
          {EVENT_CAPABILITIES.map((capability) => (
            <MainButton
              className='justify-start'
              key={capability}
              size='sm'
              type='button'
              variant={selected === capability ? 'default' : 'outline'}
              onClick={() => setSelected(capability)}
            >
              {CAPABILITY_LABELS[capability]}
            </MainButton>
          ))}
        </div>

        <DialogFooter>
          <MainButton
            size="default"
            type='button'
            variant='ghost'
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </MainButton>
          <MainButton
            isDisabled={selected === null}
            size="default"
            type='button'
            onClick={() => {
              if (!selected) return
              onSelect(selected)
              setSelected(null)
            }}
          >
            Continue
          </MainButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
