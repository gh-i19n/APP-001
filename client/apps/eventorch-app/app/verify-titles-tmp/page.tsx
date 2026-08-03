'use client'

/*
 * TEMPORARY verification harness - not part of the product.
 * Renders the renamed chapter titles in the DocumentOutline shape used by the
 * brief understanding document. Deleted after screenshotting.
 */

import { DocumentOutline } from '@eventorch/ui/components/document-outline'

const items = [
  {
    id: 'uob-identity',
    label: 'Event overview and objectives',
    icon: 'ClipboardList' as const,
    meta: '2 of 2 captured',
  },
  {
    id: 'uob-audience',
    label: 'Audience and experience',
    icon: 'Users' as const,
    meta: '3 of 3 captured',
  },
  {
    id: 'uob-requirements',
    label: 'Scope and requirements',
    icon: 'Briefcase' as const,
    meta: '6 of 6 captured',
  },
  {
    id: 'uob-constraints',
    label: 'Delivery and constraints',
    icon: 'Shield' as const,
    meta: '7 of 7 captured',
  },
]

export default function VerifyTitlesPage() {
  return (
    <div className='mx-auto max-w-4xl p-10'>
      <h2 className='mb-4 text-lg font-bold'>Renamed chapter titles</h2>
      <DocumentOutline items={items} />
    </div>
  )
}
