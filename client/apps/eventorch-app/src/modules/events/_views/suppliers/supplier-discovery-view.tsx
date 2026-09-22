'use client'

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert'
import { EmptyState } from '@eventorch/ui/components/empty-state'
import { Input } from '@eventorch/ui/components/input'
import { Label } from '@eventorch/ui/components/label'
import { PageHeader } from '@eventorch/ui/components/page-header'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { FormEvent, useState } from 'react'
import { useVendorDiscoverySearch } from '../../hooks/use-providers'
import type {
  VendorDiscoveryCategory,
  VendorDiscoverySearchParameters,
} from '../../types/vendor-discovery'

const CATEGORY_OPTIONS: readonly {
  readonly value: VendorDiscoveryCategory
  readonly label: string
}[] = [
  { value: 'VENUE', label: 'Venue' },
  { value: 'CATERING', label: 'Catering' },
  { value: 'SOUND_AV', label: 'Audio-visual production' },
  { value: 'PHOTOGRAPHY', label: 'Photography' },
  { value: 'FLORIST', label: 'Floristry' },
  { value: 'DECOR', label: 'Décor & styling' },
]

function ratingText(rating: number | null, reviewCount: number | null) {
  if (rating === null) return 'No rating available'
  return `${rating.toFixed(1)}${reviewCount === null ? '' : ` · ${reviewCount.toLocaleString()} reviews`}`
}

/** Live external supplier discovery. Results are never persisted from this view. */
export function SupplierDiscoveryView() {
  const query = useSearchParams()
  const [category, setCategory] = useState<VendorDiscoveryCategory>('VENUE')
  const [location, setLocation] = useState(query.get('location') ?? '')
  const [keyword, setKeyword] = useState(query.get('keyword') ?? '')
  const [submitted, setSubmitted] =
    useState<VendorDiscoverySearchParameters | null>(null)
  const discovery = useVendorDiscoverySearch(
    submitted ?? {
      category,
      location: '',
      keyword: '',
    },
    submitted !== null,
  )

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!location.trim()) return
    setSubmitted({
      category,
      location: location.trim(),
      keyword: keyword.trim() || undefined,
    })
  }

  return (
    <main className={cn('min-h-screen bg-background text-foreground')}>
      <section
        className={cn(
          'mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-10',
        )}
      >
        <Link
          className={cn(
            'inline-flex items-center gap-1 text-sm text-foreground-muted no-underline hover:text-foreground',
          )}
          href='/events'
        >
          <Icon name='ArrowLeft2' size={14} /> Events
        </Link>
        <PageHeader
          className={cn('mt-5')}
          description='Search live business listings by service type and location. Results are external listings, not approved Eventorch suppliers.'
          eyebrow='Suppliers'
          title='Discover suppliers'
        />

        <form
          className={cn(
            'mt-7 rounded-xl border border-border bg-surface p-5 sm:p-6',
          )}
          onSubmit={submit}
        >
          <div
            className={cn(
              'grid gap-4 md:grid-cols-2',
            )}
          >
            <div className={cn('space-y-2')}>
              <Label htmlFor='supplier-category'>Service type</Label>
              <Select
                value={category}
                onValueChange={(value) =>
                  setCategory(value as VendorDiscoveryCategory)
                }
              >
                <SelectTrigger id='supplier-category'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className={cn('space-y-2')}>
              <Label htmlFor='supplier-location'>Location</Label>
              <Input
                id='supplier-location'
                onChange={(event) => setLocation(event.target.value)}
                placeholder='City, area, or address'
                required
                value={location}
              />
            </div>
          </div>
          <div
            className={cn('mt-4 flex flex-col gap-3 sm:flex-row sm:items-end')}
          >
            <div className={cn('w-full space-y-2 sm:max-w-xl')}>
              <Label htmlFor='supplier-keyword'>
                What do you need?{' '}
                <span className={cn('font-normal text-foreground-muted')}>
                  (optional)
                </span>
              </Label>
              <Input
                id='supplier-keyword'
                onChange={(event) => setKeyword(event.target.value)}
                placeholder='For example: corporate gala, outdoor stage, halal'
                value={keyword}
              />
            </div>
            <MainButton
              className={cn('shrink-0')}
              icon={<Icon name='SearchNormal' size={16} />}
              isLeftIconVisible
              isLoading={discovery.isFetching}
              type='submit'
            >
              Find suppliers
            </MainButton>
          </div>
        </form>

        {discovery.isFetching ? (
          <div className={cn('mt-8 space-y-3')}>
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton className={cn('h-28 w-full rounded-xl')} key={index} />
            ))}
          </div>
        ) : null}
        {discovery.isError ? (
          <Alert className={cn('mt-8')} variant='destructive'>
            <Icon name='Warning2' size={16} />
            <AlertTitle>Supplier search is unavailable</AlertTitle>
            <AlertDescription>
              {discovery.error instanceof Error
                ? discovery.error.message
                : 'We could not retrieve supplier listings. Your search details are still here—try again shortly.'}
            </AlertDescription>
          </Alert>
        ) : null}
        {discovery.data ? (
          <section aria-live='polite' className={cn('mt-8')}>
            <div
              className={cn(
                'flex flex-wrap items-baseline justify-between gap-2',
              )}
            >
              <div>
                <h2 className={cn('m-0 text-lg font-semibold')}>
                  Suppliers in {submitted?.location}
                </h2>
                <p className={cn('m-0 mt-1 text-sm text-foreground-muted')}>
                  {discovery.data.totalCount} results ·{' '}
                  {
                    CATEGORY_OPTIONS.find(
                      (option) => option.value === discovery.data?.category,
                    )?.label
                  }
                </p>
              </div>
            </div>
            {discovery.data.content.length === 0 ? (
              <EmptyState
                className={cn('mt-6')}
                icon={<Icon name='SearchNormal' size={22} />}
                title='No suppliers found'
                description='Try another service type, a nearby area, or a less specific location.'
              />
            ) : (
              <ol className={cn('m-0 mt-5 space-y-3 p-0')}>
                {discovery.data.content.map((supplier) => (
                  <li
                    className={cn(
                      'list-none rounded-xl border border-border bg-surface p-4 sm:p-5',
                    )}
                    key={`${supplier.sourceProvider}-${supplier.sourceId}`}
                  >
                    <div className={cn('flex gap-4')}>
                      {supplier.photoUrl ? (
                        <img
                          alt=''
                          className={cn(
                            'size-16 shrink-0 rounded-lg object-cover',
                          )}
                          src={supplier.photoUrl}
                        />
                      ) : (
                        <span
                          className={cn(
                            'grid size-16 shrink-0 place-items-center rounded-lg bg-surface-subtle text-foreground-muted',
                          )}
                        >
                          <Icon name='Briefcase' size={20} />
                        </span>
                      )}
                      <div className={cn('min-w-0 flex-1')}>
                        <div
                          className={cn(
                            'flex flex-wrap items-start justify-between gap-2',
                          )}
                        >
                          <div>
                            <h3 className={cn('m-0 text-base font-semibold')}>
                              {supplier.name}
                            </h3>
                            <p
                              className={cn(
                                'm-0 mt-1 text-sm text-foreground-muted',
                              )}
                            >
                              {supplier.address || 'Address not available'}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'text-xs font-medium text-foreground-muted',
                            )}
                          >
                            Geoapify
                          </span>
                        </div>
                        <div
                          className={cn(
                            'mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground-muted',
                          )}
                        >
                          <span
                            className={cn('inline-flex items-center gap-1')}
                          >
                            <Icon name='Star' size={14} />
                            {ratingText(supplier.rating, supplier.reviewCount)}
                          </span>
                          {supplier.phone ? (
                            <span
                              className={cn('inline-flex items-center gap-1')}
                            >
                              <Icon name='Call' size={14} />
                              {supplier.phone}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ) : null}
      </section>
    </main>
  )
}
