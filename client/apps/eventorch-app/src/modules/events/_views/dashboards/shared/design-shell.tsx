'use client'

import { Button } from '@eventorch/ui/components/button'
import { BreadcrumbTrail } from '@eventorch/ui/components/breadcrumbs'
import { CountdownTimer } from '@eventorch/ui/components/countdown-timer'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@eventorch/ui/components/sidebar'
import { type StageStepperItem } from '@eventorch/ui/components/stage-stepper'
import { EventSwitcher } from '@eventorch/ui/lib/event-switcher'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { UserMenu } from '@eventorch/ui/lib/user-menu'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useEffect } from 'react'
import { useSession } from '@/lib/session'
import { useLogout } from '@/modules/auth'
import { NotificationBell } from '../../collaboration/notification-bell'
import { useEventStream } from '../../../hooks/use-event-stream'
import { useEventList } from '../../../hooks/use-planner-event'
import {
  canonicalizeEventPath,
  getEventLifecyclePath,
} from '../../../lib/event-routing'
import {
  EVENT_LIFECYCLE_NAVIGATION,
  buildEventBreadcrumbTrail,
  deriveCurrentStage,
  resolveStageStates,
  stageEntryHref,
  stageStatusFor,
  type EventStageSlug,
} from '../../../lib/event-navigation'
import type { EventStageStates } from '../../../types/orchestration'
import type { EventorchData, EventorchSectionId } from './design-types'
import { EventSidebar } from './event-sidebar'
import { useEventorchDesignData } from './use-design-dashboard-data'

interface DesignShellProperties {
  readonly active: EventorchSectionId
  readonly children: ReactNode | ((data: EventorchData) => ReactNode)
}

function buildStepperItems(
  stageStates: EventStageStates,
  currentStage: EventStageSlug,
  eventId: string | undefined,
): StageStepperItem[] {
  return EVENT_LIFECYCLE_NAVIGATION.map((stage) => {
    const status = stageStatusFor(stageStates, stage.id)
    return {
      id: stage.id,
      number: stage.stageNumber,
      label: stage.label,
      status:
        status === 'COMPLETE'
          ? 'complete'
          : status === 'READY_FOR_GATE'
            ? 'ready'
            : stage.id === currentStage || status === 'IN_PROGRESS'
              ? 'current'
              : 'upcoming',
      href: eventId ? stageEntryHref(stage.id, eventId) : null,
    }
  })
}

export function DesignShell({ active, children }: DesignShellProperties) {
  const router = useRouter()
  const pathname = usePathname()
  const {
    data: designData,
    eventId,
    eventStatus,
    eventStageStates,
    eventStartDate,
    isError,
    isFetching,
  } = useEventorchDesignData()
  const { data: session } = useSession()
  const logout = useLogout()
  useEventStream(eventId)
  const { data: eventList } = useEventList({ size: 50 })
  const eventName = designData?.event.name ?? 'Select an event'
  const eventClient = designData?.event.client ?? 'Eventorch'
  const owner =
    session?.user?.employee?.fullName ?? designData?.event.owner ?? 'Planner'
  const userEmail = session?.user?.employee?.email

  const stageStates = resolveStageStates(eventStageStates, eventStatus)
  const currentStage = deriveCurrentStage(stageStates)
  const stepperItems = buildStepperItems(stageStates, currentStage, eventId)

  useEffect(() => {
    const canonicalSlug = designData?.event.slug
    if (!eventId || !canonicalSlug || eventId === canonicalSlug) return
    router.replace(canonicalizeEventPath(pathname, eventId, canonicalSlug))
  }, [designData?.event.slug, eventId, pathname, router])

  return (
    <SidebarProvider className='bg-paper text-ink'>
      <EventSidebar
        active={active}
        eventId={eventId}
        stageStates={stageStates}
      />
      <SidebarInset className='min-w-0 bg-paper'>
        <header className='sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur-md'>
          <div className='flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6'>
            <SidebarTrigger
              aria-label='Toggle navigation'
              className='shrink-0 text-ink-4 hover:text-ink'
            />

            <div className='min-w-0 shrink'>
              <span className='block truncate text-xs font-medium uppercase tracking-widest text-ink-5'>
                {eventClient}
              </span>
              <span className='block truncate text-sm font-semibold text-ink'>
                {eventName}
              </span>
            </div>

            {/*<StageStepper*/}
            {/*  className="mx-auto shrink-0 px-2"*/}
            {/*  items={stepperItems}*/}
            {/*/>*/}

            <div className='ml-auto flex shrink-0 items-center justify-end gap-1.5 sm:gap-2.5'>
              {designData && designData.event.dates ? (
                <div
                  className={`hidden h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs xl:inline-flex ${
                    designData.event.isDatePast
                      ? 'bg-danger/8 border-danger/20 text-danger'
                      : 'bg-eo-card border-rule text-ink-4'
                  }`}
                >
                  <Icon name='Calendar' size={12} />
                  <span className='text-xs'>
                    {designData.event.dates}
                    {designData.event.isDatePast ? ' · Past' : ''}
                  </span>
                </div>
              ) : null}
              <div className='hidden xl:block'>
                <CountdownTimer startDate={eventStartDate} />
              </div>
              <div className='hidden lg:block'>
                <EventSwitcher
                  badge={eventClient.slice(0, 2).toUpperCase()}
                  items={(eventList?.content ?? []).map((ev) => ({
                    id: ev.id,
                    name: ev.name ?? 'Untitled event',
                    meta: ev.eventType?.replaceAll('_', ' ') ?? 'Event',
                    isActive: ev.id === eventId || ev.slug === eventId,
                  }))}
                  label={eventClient}
                  onBrowseAll={() => router.push('/events')}
                  onSelect={(id) => {
                    const ev = (eventList?.content ?? []).find(
                      (event) => event.id === id,
                    )
                    if (ev) {
                      router.push(
                        getEventLifecyclePath(
                          ev.id,
                          ev.status ?? 'PLANNING',
                          ev.slug,
                        ),
                      )
                    }
                  }}
                  sublabel={eventName}
                />
              </div>
              <NotificationBell eventId={eventId} />
              <UserMenu
                className='size-9 text-xs sm:size-8'
                email={userEmail}
                name={owner}
                onLogout={logout}
                showThemeToggle
                links={[
                  {
                    label: 'View profile',
                    href: '/settings/profile',
                    icon: 'Profile',
                  },
                  {
                    label: 'Settings',
                    href: '/settings',
                    icon: 'Settings',
                  },
                ]}
              />
            </div>
          </div>
        </header>

        <div className='sticky top-16 z-40 flex h-9 items-center border-b border-rule bg-paper/95 backdrop-blur-md px-4 sm:px-6'>
          <BreadcrumbTrail
            onBack
            items={buildEventBreadcrumbTrail(active, eventId, eventName, pathname)}
          />
        </div>

        <main className='flex min-w-0 flex-1'>
          {typeof children !== 'function' ? (
            <div className='flex w-full'>
              <div className='min-w-0 flex-1'>{children}</div>
            </div>
          ) : designData ? (
            <div className='flex w-full'>
              <div className='min-w-0 flex-1'>{children(designData)}</div>
            </div>
          ) : (
            <section className='w-full px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14'>
              <div className='rounded-lg border border-rule bg-eo-card p-4'>
                <h3 className='m-0 mb-2 text-base font-medium text-ink'>
                  {isFetching
                    ? 'Loading event snapshot'
                    : 'No planning snapshot available'}
                </h3>
                <p className='m-0 mb-3.5 text-sm leading-normal text-ink-4'>
                  {isFetching
                    ? 'Fetching the server planning snapshot for this event.'
                    : isError
                      ? 'The planning snapshot for this event is unavailable.'
                      : 'Open an event with a generated planning snapshot to view this workspace.'}
                </p>
                <Button asChild size='sm'>
                  <Link href='/events'>Open events</Link>
                </Button>
              </div>
            </section>
          )}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
