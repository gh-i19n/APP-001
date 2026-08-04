'use client'

import { Badge } from '@eventorch/ui/components/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@eventorch/ui/components/empty'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { useAuthorizationAudit, useEventAuthorization } from '../../hooks/use-planner-event'

interface AuthorizationAuditPanelProps {
  readonly eventId: string
}

/** Shows recent authorization decisions to event governance members. */
export function AuthorizationAuditPanel({ eventId }: AuthorizationAuditPanelProps) {
  const authorization = useEventAuthorization(eventId)
  const audit = useAuthorizationAudit(eventId)
  const canReview = authorization.data?.myPermissions.includes('MANAGE_TEAM') ?? false

  if (!canReview) return null

  return (
    <Card className='mt-6 border border-border-strong bg-surface'>
      <CardHeader className='border-b border-border'>
        <CardTitle className='text-lg text-foreground'>Authorization activity</CardTitle>
        <p className='text-sm text-foreground-muted'>Recent access decisions for this event.</p>
      </CardHeader>
      <CardContent className='p-0'>
        {audit.isLoading ? <p className='p-4 text-sm text-foreground-muted'>Loading authorization activity…</p> : null}
        {audit.isError ? <p className='p-4 text-sm text-danger'>Authorization activity could not be loaded.</p> : null}
        {!audit.isLoading && !audit.isError && audit.data?.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant='icon'>
                <Icon name='Shield' size={20} />
              </EmptyMedia>
              <EmptyTitle>No authorization decisions yet</EmptyTitle>
              <EmptyDescription>
                Access grants, role changes and permission checks will be
                recorded here as the team collaborates on this event.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}
        <div className='divide-y divide-rule'>
          {audit.data?.slice(0, 12).map((item) => (
            <div className='flex flex-wrap items-center justify-between gap-3 px-4 py-3' key={item.id}>
              <div className='min-w-0'>
                <p className='text-sm font-medium text-foreground'>{item.action.replaceAll('_', ' ')}</p>
                <p className='text-xs text-foreground-muted'>
                  {item.role?.replaceAll('_', ' ') ?? 'No event role'} · {item.reason?.replaceAll('_', ' ') ?? 'Policy evaluation'}
                </p>
              </div>
              <Badge variant={item.decision === 'ALLOW' ? 'success' : 'danger'}>{item.decision}</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
