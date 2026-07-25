'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@eventorch/ui/components/accordion'
import { Button } from '@eventorch/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import Link from 'next/link'
import type {
  EventorchResponsibility,
  EventorchWorkstream,
} from '../dashboards/shared/design-types'

interface WorkstreamResponsibilityBoardProps {
  readonly workstreams: readonly EventorchWorkstream[]
  readonly servicesHref?: string
  readonly canCreate?: boolean
  readonly onCreate?: () => void
  readonly onAddFromCatalog?: () => void
  readonly onEditWorkstream?: (workstream: EventorchWorkstream) => void
  readonly onCreateResponsibility?: (workstream: EventorchWorkstream) => void
  readonly onEditResponsibility?: (
    workstream: EventorchWorkstream,
    responsibility: EventorchResponsibility,
  ) => void
}

/** Translates provenance into a short label planners can scan. */
function responsibilitySourceLabel(sourceType: string | null): string {
  if (sourceType === 'EXPLICIT') return 'From Concept'
  if (sourceType === 'CONDITIONAL') return 'Conditional'
  if (sourceType === 'PLANNER_ADDED') return 'Planner added'
  return 'Suggested'
}

/** Presents accountable delivery lanes and their internal responsibilities. */
export function WorkstreamResponsibilityBoard({
  workstreams,
  servicesHref,
  canCreate = false,
  onCreate,
  onAddFromCatalog,
  onEditWorkstream,
  onCreateResponsibility,
  onEditResponsibility,
}: WorkstreamResponsibilityBoardProps) {
  const responsibilityCount = workstreams.reduce(
    (total, workstream) => total + workstream.responsibilities.length,
    0,
  )
  const serviceCount = workstreams.reduce(
    (total, workstream) => total + workstream.services,
    0,
  )

  return (
    <div
      className='mt-4 rounded-lg border border-rule bg-eo-card'
      data-tour='workstreams'
    >
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3'>
        <div className='flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-4'>
          <span>
            <strong className='font-semibold text-ink'>
              {workstreams.length}
            </strong>{' '}
            workstreams
          </span>
          <span>
            <strong className='font-semibold text-ink'>
              {responsibilityCount}
            </strong>{' '}
            internal responsibilities
          </span>
          <span>
            <strong className='font-semibold text-ink'>{serviceCount}</strong>{' '}
            external services
          </span>
        </div>
        {canCreate && onCreate ? (
          onAddFromCatalog ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size='icon'
                  variant='outline'
                  aria-label='Workstream actions'
                  title='Workstream actions'
                >
                  <Icon name='MoreHorizontal' size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end'>
                <DropdownMenuItem onSelect={onCreate}>
                  <Icon name='Plus' size={13} />
                  New workstream
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onAddFromCatalog}>
                  <Icon name='ClipboardList' size={13} />
                  Add from corporate catalog
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button size='sm' variant='outline' onClick={onCreate}>
              <Icon name='Plus' size={14} />
              New workstream
            </Button>
          )
        ) : null}
      </div>

      {workstreams.length === 0 ? (
        <div className='px-4 py-12 text-center'>
          <p className='text-sm font-medium text-ink'>No workstreams yet</p>
          <p className='mt-1 text-sm text-ink-4'>
            Generate Coordination from the approved Concept or create a
            workstream manually.
          </p>
        </div>
      ) : (
        <Accordion
          className='flex w-full flex-col gap-3 p-4'
          type='multiple'
          defaultValue={workstreams.slice(0, 2).map((item) => item.id)}
        >
          {workstreams.map((workstream) => (
            <AccordionItem
              className='overflow-hidden rounded-lg border border-rule bg-eo-card shadow-xs last:border-rule'
              key={workstream.id}
              value={workstream.id}
            >
              <AccordionTrigger className='px-4 hover:no-underline'>
                <div className='min-w-0 flex-1'>
                  <div className='flex flex-wrap items-baseline gap-x-3 gap-y-1'>
                    <span className='font-serif text-base font-semibold text-ink'>
                      {workstream.name}
                    </span>
                    <span className='text-xs font-normal text-ink-4'>
                      {workstream.responsibilities.length} responsibilities
                    </span>
                    <span className='text-xs font-normal text-ink-4'>
                      {workstream.services} external services
                    </span>
                  </div>
                  <p className='mt-1 line-clamp-2 max-w-4xl whitespace-normal text-xs font-normal leading-relaxed text-ink-4'>
                    {workstream.description ?? 'Delivery scope to be defined.'}
                  </p>
                </div>
                <div className='hidden shrink-0 text-right md:block'>
                  <p className='text-xs font-medium text-ink'>
                    {workstream.lead?.name ?? 'Lead unassigned'}
                  </p>
                  <p className='text-xs font-normal text-ink-5'>
                    {workstream.ownerRole ?? 'Owner role not set'}
                  </p>
                </div>
              </AccordionTrigger>

              <AccordionContent className='bg-paper-2 px-4 pb-4'>
                {canCreate && (onCreateResponsibility || onEditWorkstream) ? (
                  <div className='flex justify-end gap-2 border-b border-rule-2 py-2'>
                    {onEditWorkstream ? (
                      <Button
                        size='sm'
                        variant='ghost'
                        onClick={() => onEditWorkstream(workstream)}
                      >
                        <Icon name='Pencil' size={13} />
                        Edit workstream
                      </Button>
                    ) : null}
                    {onCreateResponsibility ? (
                      <Button
                        size='sm'
                        variant='ghost'
                        onClick={() => onCreateResponsibility(workstream)}
                      >
                        <Icon name='Plus' size={13} />
                        Add responsibility
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                <div>
                  {workstream.responsibilities.length > 0 ? (
                    workstream.responsibilities.map((responsibility) => (
                      <div
                        className='grid gap-2 border-b border-rule-2 py-3 last:border-b-0 md:grid-cols-4'
                        key={responsibility.id}
                      >
                        <div className='min-w-0 md:col-span-3'>
                          <div className='flex flex-wrap items-center gap-2'>
                            <p className='text-sm font-medium text-ink'>
                              {responsibility.title}
                            </p>
                            <span className='rounded-full border border-rule-2 bg-eo-card px-2 py-0.5 text-xs text-ink-4'>
                              {responsibility.status.toLowerCase()}
                            </span>
                            <span className='text-xs text-ink-5'>
                              {responsibilitySourceLabel(
                                responsibility.sourceType,
                              )}
                            </span>
                          </div>
                          {responsibility.description ? (
                            <p className='mt-1 whitespace-normal text-sm leading-relaxed text-ink-4'>
                              {responsibility.description}
                            </p>
                          ) : null}
                        </div>
                        <div className='flex items-start justify-between gap-2 md:justify-end md:text-right'>
                          <div>
                            <p className='text-xs font-medium text-ink'>
                              {responsibility.assignedMember?.name ??
                                'Not assigned'}
                            </p>
                            <p className='mt-0.5 text-xs text-ink-5'>
                              {responsibility.suggestedOwnerRole ??
                                workstream.ownerRole ??
                                'Suggested role not set'}
                            </p>
                          </div>
                          {canCreate && onEditResponsibility ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  aria-label={`Actions for ${responsibility.title}`}
                                  title='Responsibility actions'
                                >
                                  <Icon name='MoreHorizontal' size={14} />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align='end'>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    onEditResponsibility(
                                      workstream,
                                      responsibility,
                                    )
                                  }
                                >
                                  <Icon name='Pencil' size={13} />
                                  Edit responsibility
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className='py-4 text-sm text-ink-4'>
                      No internal responsibilities have been defined for this
                      workstream yet.
                    </p>
                  )}
                </div>

                {servicesHref && workstream.services > 0 ? (
                  <div className='mt-3 flex justify-end'>
                    {/* Carries the lane so Services opens scoped to it, matching
                        the count promised in this link. */}
                    <Link
                      className='inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline'
                      href={`${servicesHref}?workstream=${encodeURIComponent(workstream.id)}`}
                    >
                      View {workstream.services} external service
                      {workstream.services === 1 ? '' : 's'}
                      <Icon name='ArrowRight' size={12} />
                    </Link>
                  </div>
                ) : null}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  )
}
