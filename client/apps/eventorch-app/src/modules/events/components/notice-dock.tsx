'use client'

import { Icon } from '@eventorch/ui/lib/icons/icon'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { cn } from '@eventorch/ui/lib/utils'
import Link from 'next/link'
import {
  useNoticeDockStore,
  type DockNoticeTone,
} from '../stores/notice-dock-store'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'

const toneCard: Record<DockNoticeTone, string> = {
  ok: 'border-success/20 bg-success-subtle',
  warn: 'border-warning/20 bg-warning-subtle',
  risk: 'border-danger/20 bg-danger-subtle',
  info: 'border-info-blue/40 bg-info-blue-subtle',
}

const toneIcon: Record<DockNoticeTone, AnyIconName> = {
  ok: 'TickCircle',
  warn: 'Warning2',
  risk: 'Danger',
  info: 'Info',
}

const toneIconColor: Record<DockNoticeTone, string> = {
  ok: 'text-success',
  warn: 'text-warning',
  risk: 'text-danger',
  info: 'text-info-blue',
}

/**
 * The workspace notice dock: announcement-style notices wait here — below the
 * navigation, above the account footer — instead of pushing workspace content
 * down. Each notice dismisses individually; an empty dock renders nothing, so
 * the sidebar is untouched until the first announcement arrives. Hidden in
 * icon-collapsed mode, where there is no room for reading text.
 */
export function NoticeDock() {
  const notices = useNoticeDockStore((state) => state.notices)
  const dismiss = useNoticeDockStore((state) => state.dismiss)

  if (notices.length === 0) return null

  return (
    <div
      aria-label='Workspace notices'
      className='group-data-[collapsible=icon]:hidden'
      role='region'
    >
      <ul className='m-0 space-y-2 p-0'>
        {notices.map((notice) => (
          <li
            className={cn(
              'rounded-lg border p-3',
              toneCard[notice.tone],
            )}
            key={notice.key}
          >
            <div className='flex items-start gap-2'>
              <Icon
                aria-hidden
                className={cn('mt-px shrink-0', toneIconColor[notice.tone])}
                name={toneIcon[notice.tone]}
                size={13}
              />
              <div className='min-w-0 flex-1'>
                <p className='m-0 text-[11px] font-semibold leading-snug text-foreground'>
                  {notice.title}
                </p>
                {notice.description ? (
                  <p className='m-0 mt-0.5 text-[11px] leading-relaxed text-foreground-muted'>
                    {notice.description}
                  </p>
                ) : null}
                {notice.href ? (
                  <Link
                    className='mt-1 inline-block text-xs font-medium text-foreground underline-offset-4 hover:underline'
                    href={notice.href}
                  >
                    {notice.hrefLabel ?? 'Open'}
                  </Link>
                ) : null}
              </div>
              <MainButton
                ariaLabel={`Dismiss: ${notice.title}`}
                className='h-6 w-6 shrink-0 text-foreground-muted hover:text-foreground'
                onClick={() => dismiss(notice.key)}
                size='icon'
                type='button'
                variant='ghost'
              >
                <Icon name='CloseCircle' size={13} />
              </MainButton>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
