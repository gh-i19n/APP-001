'use client'

import { Progress } from '@eventorch/ui/components/progress'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { BriefIngestionResponse } from '../types/corporate-planning'

const stages = [
  { key: 'RECEIVED', title: 'Source saved', detail: 'Your document is safely stored.' },
  { key: 'READING', title: 'Read the brief', detail: 'Reading the text from your source.' },
  { key: 'ANALYZING', title: 'Understand the event', detail: 'Identifying the details and requirements in the brief.' },
  { key: 'VALIDATING', title: 'Check the details', detail: 'Checking values, sources, and changes before review.' },
] as const

export function BriefIntakeProgress({ attempt }: { readonly attempt?: BriefIngestionResponse | null }) {
  const complete = attempt?.status === 'READY_FOR_REVIEW'
  const index = complete ? stages.length : Math.max(0, stages.findIndex(stage => stage.key === attempt?.status))
  const current = stages[index]
  return (
    <div className='grid min-w-0 gap-8 py-6 sm:grid-cols-2 sm:items-center'>
      <div className='space-y-4'>
        <Icon name={complete ? 'TickCircle' : 'MagicStar'} size={26} />
        <h2 className='text-xl font-semibold'>{complete ? 'Your brief is ready to review' : 'Preparing your brief'}</h2>
        <p aria-live='polite' role='status' className='text-sm text-foreground-muted'>
          {attempt ? current?.detail ?? attempt.message : 'Saving your source. Analysis will continue after it is saved.'}
        </p>
        <Progress aria-label='Brief processing stages complete' value={index / stages.length * 100} />
        <p className='text-xs text-foreground-muted'>You can close this window. Processing continues in the background.</p>
      </div>
      <ol aria-label='Brief processing stages' className='space-y-4'>
        {stages.map((stage, position) => (
          <li key={stage.key} aria-current={position === index ? 'step' : undefined} className='flex gap-3'>
            <Icon name={position < index || position === 0 && !!attempt ? 'TickCircle' : 'Clock'} size={18} className={position < index ? 'text-success' : 'text-foreground-muted'} />
            <div><p className='text-sm font-medium'>{stage.title}</p><p className='text-xs text-foreground-muted'>{stage.detail}</p></div>
          </li>
        ))}
      </ol>
    </div>
  )
}
