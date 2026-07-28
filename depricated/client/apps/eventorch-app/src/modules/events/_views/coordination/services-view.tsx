'use client'

import { Button } from '@eventorch/ui/components/button'
import { Progress } from '@eventorch/ui/components/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@eventorch/ui/components/table'

import { Icon } from '@eventorch/ui/lib/icons/icon'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import {
  useAddCatalogServiceMutation,
  useDeleteServiceMutation,
  useDuplicateServiceMutation,
  usePlanningDashboardSnapshotByEvent,
  useRemoveCatalogServiceMutation,
  useCapabilityCatalog,
} from '../../hooks/use-corporate-plan'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu'
import { DesignShell } from '../dashboards/shared/design-shell'
import {
  CAPABILITY_LABELS,
  EVENT_CAPABILITIES,
  type EventCapability,
} from '../../types/corporate-planning'
import { CapabilityServicesModal } from '../dashboards/shared/capability-services-modal'
import { CreateServiceModal } from '../dashboards/shared/create-service-modal'
import { SelectServiceCapabilityDialog } from './select-service-capability-dialog'
import type {
  EventorchData,
  EventorchService,
  EventorchTone,
} from '../dashboards/shared/design-types'
import { pillClass, readableStatus } from '../dashboards/shared/design-utils'
type ServiceFilter = 'all' | 'risk' | 'warn'

/** Status-tab labels, reused in empty-state copy so both stay in step. */
const filterLabels: Record<ServiceFilter, string> = {
  all: 'All',
  risk: 'Needs attention',
  warn: 'In progress',
}

/**
 * Selects the readiness bar's fill color for a service tone.
 *
 * These are indicator background colors for the shared `Progress` primitive.
 * The rows previously used a raw `<progress>` element, which browsers paint
 * with their own native chrome, so the bars never matched the design tokens.
 */
function readinessProgressClass(tone: EventorchTone): string {
  if (tone === 'risk') return 'bg-risk'
  if (tone === 'warn') return 'bg-warn'
  return 'bg-ok'
}

/**
 * Renders a desktop service row.
 *
 * The row leads with the service name and folds its supporting facts — status,
 * provider, and the generated scope line — underneath it, because those three
 * were previously columns of their own that stayed empty or identical on every
 * row and cost width the owner names needed. Scope is clamped to two lines so
 * rows keep a predictable height; the full text lives in the service workspace
 * one click away.
 */
function ServiceTableRow({
  service,
  capabilityName,
  approved,
  planId,
  eventId,
  onOpen,
}: {
  readonly service: EventorchService
  readonly capabilityName: string
  readonly approved: boolean
  readonly planId: string | undefined
  readonly eventId: string | undefined
  readonly onOpen: () => void
}) {
  const duplicate = useDuplicateServiceMutation(eventId, planId)
  const deleteService = useDeleteServiceMutation(eventId, planId)
  const canAct = !approved && planId !== undefined
  const ownerName = service.assignedMember?.name ?? service.owner
  const statusLabel = service.isAtRisk
    ? 'At risk'
    : readableStatus(service.tone)

  return (
    <TableRow
      className='group cursor-pointer transition-colors duration-150 hover:bg-paper-2'
      onClick={onOpen}
    >
      <TableCell className='align-middle'>
        {/* Capped so a long scope line can't widen the column indefinitely;
            the truncation below needs a bounded box to work against. */}
        <div className='min-w-0 max-w-lg'>
          <div className='flex min-w-0 items-center gap-2'>
            <span className='truncate text-sm font-semibold text-ink'>
              {service.name}
            </span>
          </div>
          {/* {service.scope ? (
            <span className='mt-0.5 block truncate text-xs leading-relaxed text-ink-4'>
              {service.scope}
            </span>
          ) : null} */}
          <div className='mt-1 flex min-w-0 items-center gap-2 text-xs text-ink-5'>
            <span className='shrink-0 font-mono tracking-wide'>
              {service.code}
            </span>
            <span aria-hidden='true'>·</span>
            <span className='truncate'>
              {service.provider ? service.provider : 'No provider yet'}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className='align-middle  text-sm text-ink-3'>
        <span className='block whitespace-nowrap'>{capabilityName}</span>
      </TableCell>
      <TableCell className='align-middle text-sm'>
        <div className='flex min-w-0 items-center gap-2 whitespace-nowrap'>
          <span className='grid size-6 shrink-0 place-items-center rounded-full border border-rule bg-accent-tint text-xs font-semibold text-accent-ink'>
            {service.assignedMember?.initials ?? service.ownerInitials}
          </span>
          <span className='min-w-0 truncate' title={ownerName}>
            {ownerName}
          </span>
        </div>
      </TableCell>
      <TableCell className='align-middle'>
        <div className='flex items-center gap-2'>
          <Progress
            aria-label={`${service.name} readiness`}
            className='h-1.5 w-16 shrink-0 bg-paper-3'
            indicatorClassName={readinessProgressClass(service.tone)}
            value={service.readiness}
          />
          <span className='w-8 shrink-0 text-right font-mono text-xs tabular-nums text-ink-3'>
            {service.readiness}%
          </span>
        </div>
      </TableCell>
      <TableCell className='align-middle  text-sm text-ink-3'>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${pillClass(service.tone)}`}
        >
          {statusLabel}
        </span>
      </TableCell>
      <TableCell
        className='align-middle text-right pr-4'
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type='button'
              aria-label='Service actions'
              className='grid place-items-center w-7 h-7 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors'
            >
              <Icon name='MoreHorizontal' size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            <DropdownMenuItem onClick={onOpen}>Open workspace</DropdownMenuItem>
            {canAct ? (
              <>
                <DropdownMenuItem
                  disabled={duplicate.isPending}
                  onClick={() => duplicate.mutate(service.id)}
                >
                  {duplicate.isPending ? 'Duplicating…' : 'Duplicate'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className='text-destructive focus:text-destructive'
                  disabled={deleteService.isPending}
                  onClick={() => deleteService.mutate(service.id)}
                >
                  {deleteService.isPending ? 'Deleting…' : 'Delete'}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

/** Presents the complete external-service summary without clipping its scope. */
function MobileServiceCard({
  service,
  capabilityName,
  onOpen,
}: {
  readonly service: EventorchService
  readonly capabilityName: string
  readonly onOpen: () => void
}) {
  return (
    <button
      className='w-full rounded-lg border border-rule bg-eo-card p-4 text-left transition-colors hover:border-accent/40 hover:bg-paper-2'
      onClick={onOpen}
      type='button'
    >
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          <div className='font-mono text-xs uppercase tracking-widest text-ink-5'>
            {service.code}
          </div>
          <h3 className='mt-1 text-sm font-semibold leading-snug text-ink'>
            {service.name}
          </h3>
        </div>
        <span
          className={`inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium ${pillClass(service.tone)}`}
        >
          {service.isAtRisk ? 'At risk' : readableStatus(service.tone)}
        </span>
      </div>

      <p className='mt-2 whitespace-normal wrap-break-word text-xs leading-relaxed text-ink-4'>
        {service.scope}
      </p>

      <div className='mt-3 border-t border-rule pt-3 text-xs'>
        <div className='uppercase tracking-wider text-ink-5'>Capability</div>
        <div className='mt-1 whitespace-normal text-ink-3'>
          {capabilityName}
        </div>
      </div>

      <div className='mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-3 text-xs'>
        <div className='min-w-0'>
          <div className='text-xs uppercase tracking-wider text-ink-5'>
            Owner
          </div>
          <div className='mt-1 truncate text-ink-3'>
            {service.assignedMember?.name ?? service.owner}
          </div>
        </div>
        <div className='min-w-0'>
          <div className='text-xs uppercase tracking-wider text-ink-5'>
            Provider
          </div>
          <div className='mt-1 truncate text-ink-3'>
            {service.provider || 'Unassigned'}
          </div>
        </div>
      </div>

      <div className='mt-3 flex items-center gap-3'>
        <Progress
          aria-label={`${service.name} readiness`}
          className='h-1.5 flex-1 bg-paper-3'
          indicatorClassName={readinessProgressClass(service.tone)}
          value={service.readiness}
        />
        <span className='font-mono text-xs tabular-nums text-ink-3'>
          {service.readiness}%
        </span>
      </div>
    </button>
  )
}

/** Owns the flat service register and its service-specific editing flows. */
function ServiceRows({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId).data
  const planId = snapshot?.overview.planId
  const approved = snapshot?.overview.status === 'PLANNING_APPROVED'

  const router = useRouter()
  const searchParams = useSearchParams()
  const [filter, setFilter] = useState<ServiceFilter>('all')
  const [selectCapabilityOpen, setSelectCapabilityOpen] = useState(false)
  const [serviceCatalogCapability, setServiceCatalogCapability] =
    useState<EventCapability | null>(null)
  const [createServiceCapability, setCreateServiceCapability] =
    useState<EventCapability | null>(null)
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false)
  const [togglingServiceSlug, setTogglingServiceSlug] = useState<string | null>(
    null,
  )

  const catalogQuery = useCapabilityCatalog(
    serviceCatalogCapability ? planId : undefined,
    serviceCatalogCapability ?? undefined,
  )
  const addCatalogService = useAddCatalogServiceMutation(
    planId,
    serviceCatalogCapability ?? undefined,
    eventId,
  )
  const removeCatalogService = useRemoveCatalogServiceMutation(
    planId,
    serviceCatalogCapability ?? undefined,
    eventId,
  )

  /** Opens the canonical workspace for one external service record. */
  const openService = (serviceId: string) => {
    if (!eventId) return
    router.push(`/events/${eventId}/services/${serviceId}`)
  }

  // Legacy deep links (?service=<id>) resolve to the single service surface.
  const deepLinkedServiceId = searchParams.get('service')
  useEffect(() => {
    if (!deepLinkedServiceId || !eventId) return
    router.replace(`/events/${eventId}/services/${deepLinkedServiceId}`)
  }, [deepLinkedServiceId, eventId, router])

  // Capability names are labels in Services, never editable controls.
  const capabilityNames = useMemo(
    () =>
      new Map<string, string>(
        data.capabilities.map(
          (capability) => [capability.capability, capability.name] as const,
        ),
      ),
    [data.capabilities],
  )

  // Master Plan links here with ?capability=<name> so the planner lands on the
  // lane they clicked instead of the whole register. Ignored when the lane is
  // unknown, so a stale link degrades to the full list rather than an empty one.
  const requestedCapability = searchParams.get('capability')
  const capabilityFilterId =
    requestedCapability && capabilityNames.has(requestedCapability as EventCapability)
      ? (requestedCapability as EventCapability)
      : null
  const capabilityFilterName = capabilityFilterId
    ? (capabilityNames.get(capabilityFilterId) ?? null)
    : null

  /** Drops the lane scope without losing the planner's place on the page. */
  const clearCapabilityFilter = () => {
    if (!eventId) return
    router.replace(`/events/${eventId}/coordination/services`)
  }

  // Naming the active filters matters: without it, an empty lane and a lane
  // whose services simply fall outside the status tab look identical.
  const emptyStateMessage = capabilityFilterName
    ? filter === 'all'
      ? `No external services in ${capabilityFilterName} yet.`
      : `No ${filterLabels[filter].toLowerCase()} services in ${capabilityFilterName}.`
    : 'No services match this filter.'

  const filteredServices = useMemo<readonly EventorchService[]>(() => {
    const byCapability = capabilityFilterId
      ? data.services.filter(
          (service) => service.capability === capabilityFilterId,
        )
      : data.services
    if (filter === 'all') return byCapability
    return byCapability.filter((s) => s.tone === filter)
  }, [data.services, filter, capabilityFilterId])

  const visibleCapabilityCount = useMemo(
    () =>
      new Set(
        filteredServices
          .map((service) => service.capability)
          .filter((capability): capability is EventCapability =>
            capability !== null && capabilityNames.has(capability),
          ),
      ).size,
    [filteredServices, capabilityNames],
  )

  /** Activates or removes one catalog service beneath the selected lane. */
  function toggleCatalogService(serviceSlug: string, currentlyActive: boolean) {
    setTogglingServiceSlug(serviceSlug)
    const mutation = currentlyActive ? removeCatalogService : addCatalogService
    mutation.mutate(serviceSlug, {
      onSettled: () => setTogglingServiceSlug(null),
    })
  }

  const filterCounts = useMemo(
    () => ({
      all: data.services.length,
      risk: data.services.filter((s) => s.tone === 'risk').length,
      warn: data.services.filter((s) => s.tone === 'warn').length,
    }),
    [data.services],
  )

  return (
    <>
      {/* Filter strip */}
      <div className='flex gap-1.5 overflow-x-auto border-b border-rule bg-paper px-4 sm:px-6 lg:px-10'>
        {(['all', 'risk', 'warn'] as const).map((f) => (
          <button
            key={f}
            className={`inline-flex items-center gap-2 h-11 px-2 text-sm whitespace-nowrap border-b-2 bg-transparent cursor-pointer ${filter === f ? 'text-ink border-b-accent' : 'text-ink-4 border-transparent'}`}
            onClick={() => setFilter(f)}
            type='button'
          >
            {filterLabels[f]}
            <span className='rounded-full bg-paper-2 border border-rule text-ink-4 font-mono text-xs px-1.5 py-0.5'>
              {filterCounts[f]}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className='px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6'>
        <div className='mb-4 flex flex-wrap items-center gap-2'>
          {/* Scoped to one capability the tally is noise, and the chip
              beside this already names the lane. */}
          <span className='text-sm text-ink-4'>
            <strong className='font-semibold text-ink'>
              {filteredServices.length}
            </strong>{' '}
            external service{filteredServices.length === 1 ? '' : 's'}
            {capabilityFilterName ? null : (
              <>
                {' across '}
                <strong className='font-semibold text-ink'>
                  {visibleCapabilityCount}
                </strong>{' '}
                capabilit{visibleCapabilityCount === 1 ? 'y' : 'ies'}
              </>
            )}
          </span>
          {capabilityFilterName ? (
            <button
              type='button'
              className='inline-flex items-center gap-1.5 rounded-full border border-rule-2 bg-paper-2 py-0.5 pl-2.5 pr-1.5 text-xs font-medium text-ink transition-colors hover:border-ink-5'
              onClick={clearCapabilityFilter}
              aria-label={`Clear the ${capabilityFilterName} capability filter`}
            >
              {capabilityFilterName}
              <Icon name='X' className='size-3 text-ink-4' />
            </button>
          ) : null}
          <div className='hidden flex-1 sm:block' />
          {!approved && planId ? (
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => setSelectCapabilityOpen(true)}
            >
              <Icon name='Plus' className='size-3' />
              Add external service
            </Button>
          ) : null}
        </div>

        <div className='space-y-2 xl:hidden'>
          {filteredServices.length ? (
            filteredServices.map((service) => (
              <MobileServiceCard
                key={service.id}
                onOpen={() => openService(service.id)}
                service={service}
                capabilityName={
                  (service.capability
                    ? capabilityNames.get(service.capability)
                    : null) ?? 'Unassigned'
                }
              />
            ))
          ) : (
            <div className='rounded-lg border border-rule bg-eo-card p-4 text-sm text-ink-4'>
              {emptyStateMessage}
            </div>
          )}
        </div>

        <div
          data-tour='services'
          className='hidden overflow-hidden rounded-lg border border-rule bg-eo-card xl:block'
        >
          {/* Auto layout, not `table-fixed`: fixed layout divides the full
              width between columns by proportion, so on a wide monitor every
              column inflates and the content floats in empty space. Letting the
              browser size columns to their content keeps the row tight, and the
              service column below claims the remaining width. */}
          <Table className=''>
            <TableHeader>
              <TableRow className='bg-paper-2 hover:bg-paper-2'>
                {/* Only Service is elastic (`w-full` absorbs the leftover
                    width); the rest are sized to their longest real content and
                    never stretch, which is what keeps the gaps from opening up
                    on a wide screen. */}
                <TableHead className='w-full'>Service</TableHead>
                <TableHead className='whitespace-nowrap'>Capability</TableHead>
                <TableHead className='whitespace-nowrap'>Owner</TableHead>
                <TableHead className='whitespace-nowrap'>Readiness</TableHead>
                <TableHead className='whitespace-nowrap'>Status</TableHead>
                <TableHead className='w-10' />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredServices.length ? (
                filteredServices.map((service) => (
                  <ServiceTableRow
                    key={service.id}
                    service={service}
                    capabilityName={
                      (service.capability
                        ? capabilityNames.get(service.capability)
                        : null) ?? 'Unassigned'
                    }
                    approved={approved}
                    planId={planId}
                    eventId={eventId}
                    onOpen={() => openService(service.id)}
                  />
                ))
              ) : (
                <TableRow>
                  <TableCell className='text-ink-4 text-sm' colSpan={5}>
                    <div className='py-4 pl-10'>{emptyStateMessage}</div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <SelectServiceCapabilityDialog
        open={selectCapabilityOpen}
        onOpenChange={setSelectCapabilityOpen}
        onSelect={(capability) => {
          setSelectCapabilityOpen(false)
          setServiceCatalogCapability(capability)
        }}
      />
      <CapabilityServicesModal
        open={serviceCatalogCapability !== null}
        onOpenChange={(open) => {
          if (!open) setServiceCatalogCapability(null)
        }}
        capabilityName={
          serviceCatalogCapability
            ? CAPABILITY_LABELS[serviceCatalogCapability]
            : ''
        }
        services={catalogQuery.data?.services ?? []}
        isLoading={catalogQuery.isLoading}
        togglingSlug={togglingServiceSlug}
        onToggle={toggleCatalogService}
        onCreateService={() => {
          setCreateServiceCapability(serviceCatalogCapability)
          setCreateServiceModalOpen(true)
        }}
      />
      <CreateServiceModal
        open={createServiceModalOpen}
        onOpenChange={(open) => {
          setCreateServiceModalOpen(open)
          if (!open) setCreateServiceCapability(null)
        }}
        planId={planId}
        eventId={eventId ?? ''}
        defaultCapability={createServiceCapability}
        capabilities={EVENT_CAPABILITIES.map((capability) => ({
          id: capability,
          label: CAPABILITY_LABELS[capability],
        }))}
      />
    </>
  )
}

// ─── Page export ─────────────────────────────────────────────────────────────

/** Renders the provider-facing service register, read-only on capabilities. */
export function ServicesView() {
  return (
    <DesignShell active='coordination'>
      {(data) => (
        <div className='animate-in max-w-7xl! mx-auto fade-in duration-200'>
          <div className='border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8'>
            <div className='flex items-end justify-between gap-4'>
              <div>
                <p className='mb-2 text-xs font-semibold uppercase tracking-widest text-accent'>
                  External provider coordination
                </p>
                <h1 className='font-serif text-3xl font-normal tracking-tight text-ink mb-1.5 m-0'>
                  Services
                </h1>
                <p className='text-ink-4 text-sm max-w-2xl'>
                  Coordinate event capabilities delivered by venues, vendors,
                  agencies, and specialist providers.
                </p>
              </div>
            </div>
          </div>
          <ServiceRows data={data} />
        </div>
      )}
    </DesignShell>
  )
}
