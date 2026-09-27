'use client'

import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { feedback } from '@/lib/tools/feedback'
import { useBriefChanges, useDecideBriefChange } from '../hooks/use-corporate-plan'
import { EventActionGuard } from './event-permission-guard'

function label(value: string) {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\./g, ' · ').replace(/^./, char => char.toUpperCase())
}
function describe(value: unknown): string {
  if (value == null || value === '' || Array.isArray(value) && value.length === 0) return 'Not included in this brief'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(describe).join('\n')
  if (typeof value === 'object') return Object.entries(value).filter(([, v]) => v != null).map(([key, v]) => `${label(key)}: ${describe(v)}`).join('\n')
  return String(value)
}
export function BriefReplacementReview({ eventId }: { readonly eventId?: string }) {
  const query = useBriefChanges(eventId)
  const decide = useDecideBriefChange(eventId)
  if (query.isError) return <InlineNotice className='mt-6' title='Could not load changes for review' tone='warn'><MainButton size='sm' onClick={() => query.refetch()}>Try again</MainButton></InlineNotice>
  if (!query.data?.length) return null
  return (
    <section aria-labelledby='brief-changes-title' className='mt-8 space-y-5'>
      <div>
        <h2 id='brief-changes-title' className='flex items-center gap-2 text-lg font-semibold'><Icon name='DocumentText' size={20} />Review changes from the updated brief</h2>
        <p className='mt-1 text-sm text-foreground-muted'>The current values stay in place until you decide. Check these {query.data.length} changes before confirming the brief.</p>
      </div>
      {query.data.map(change => (
        <details key={change.id} className='rounded-lg bg-surface-subtle p-4'>
          <summary className='cursor-pointer text-sm font-semibold'>{label(change.path)}</summary>
          <div className='mt-4 grid min-w-0 gap-5 sm:grid-cols-2'>
            <div><p className='text-xs font-medium text-foreground-muted'>Current brief</p><p className='mt-2 whitespace-pre-wrap break-words text-sm'>{describe(change.current)}</p></div>
            <div><p className='text-xs font-medium text-foreground-muted'>Updated brief</p><p className='mt-2 whitespace-pre-wrap break-words text-sm'>{describe(change.proposed)}</p></div>
          </div>
          <EventActionGuard action='EDIT_CONCEPT' eventId={eventId}>
            <div className='mt-4 flex flex-wrap gap-3'>
              <MainButton size='sm' variant='outline' disabled={decide.isPending} onClick={() => decide.mutate({ id: change.id, useUpdated: false }, { onError: e => feedback.error(e, 'Could not save your choice.') })}>Keep current value</MainButton>
              <MainButton size='sm' disabled={decide.isPending} onClick={() => decide.mutate({ id: change.id, useUpdated: true }, { onError: e => feedback.error(e, 'Could not save your choice.') })}>Use updated brief</MainButton>
            </div>
          </EventActionGuard>
        </details>
      ))}
    </section>
  )
}
