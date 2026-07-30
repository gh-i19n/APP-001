'use client'

import { Badge } from '@eventorch/ui/components/badge'
import { useEventAuthorization } from '../../../hooks/use-planner-event'
import { canEventAction } from '../../../lib/event-authorization'

interface EventAuthorizationStatusProps {
  readonly eventId?: string
}

/** Makes the current event role and effective governance boundary visible. */
export function EventAuthorizationStatus({ eventId }: EventAuthorizationStatusProps) {
  const authorization = useEventAuthorization(eventId)
  if (!eventId || authorization.isLoading || !authorization.data) return null

  const snapshot = {
    role: authorization.data.myEventRole,
    permissions: authorization.data.myPermissions,
  }
  const canGovern = canEventAction(snapshot, 'GOVERN_COORDINATION')
  const role = authorization.data.myEventRole?.replaceAll('_', ' ') ?? 'Organization administrator'

  return (
    <div className='flex min-h-9 items-center justify-between gap-3 border-b border-rule bg-eo-card px-4 py-2 text-xs sm:px-6'>
      <span className='truncate text-ink-4'>Your event role: <span className='font-medium text-ink'>{role}</span></span>
      <Badge variant={canGovern ? 'info' : 'outline'}>{canGovern ? 'Governance access' : 'Assigned-work access'}</Badge>
    </div>
  )
}
