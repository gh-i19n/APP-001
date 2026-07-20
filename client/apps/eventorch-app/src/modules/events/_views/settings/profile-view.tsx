'use client'

import { type ReactNode, useState } from 'react'
import {
  useUserProfile,
  useUpdateUserProfileMutation,
} from '@/modules/events/hooks/use-user-profile'
import { Input } from '@eventorch/ui/components/input'
import { Button } from '@eventorch/ui/components/button'
import { Badge } from '@eventorch/ui/components/badge'
import { UserAvatarProfile } from '@eventorch/ui/lib/utils/user-avatar-profile'
import { formatTimestamp } from '@eventorch/ui/lib/utils'

function EditorShell({
  onEdit,
  onCancel,
  editing,
  children,
}: {
  readonly onEdit: () => void
  readonly onCancel: () => void
  readonly editing: boolean
  readonly children: ReactNode
}) {
  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <h3 className='text-sm font-semibold text-ink'>Identity info</h3>
        {!editing && (
          <Button size='sm' variant='ghost' onClick={onEdit}>
            Edit
          </Button>
        )}
        {editing && (
          <Button size='sm' variant='ghost' onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      {children}
    </div>
  )
}

export function ProfileView() {
  const { data: profile, isLoading, isError } = useUserProfile()
  const updateMutation = useUpdateUserProfileMutation()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ firstName: '', lastName: '' })

  if (isLoading) {
    return (
      <div className='space-y-6'>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className='h-24 rounded-xl bg-eo-card animate-pulse' />
        ))}
      </div>
    )
  }

  if (isError || !profile) {
    return (
      <div className='rounded-lg border border-rule bg-danger-50 px-4 py-3 text-sm text-danger'>
        Failed to load profile. Please refresh the page.
      </div>
    )
  }

  const handleEdit = () => {
    setDraft({ firstName: profile.firstName, lastName: profile.lastName })
    setEditing(true)
  }

  const handleCancel = () => {
    setDraft({ firstName: '', lastName: '' })
    setEditing(false)
  }

  const handleSave = () => {
    updateMutation.mutate(
      { firstName: draft.firstName, lastName: draft.lastName },
      {
        onSuccess: () => {
          setEditing(false)
          setDraft({ firstName: '', lastName: '' })
        },
      },
    )
  }

  return (
    <div className='space-y-6'>
      {/* Identity header */}
      <div className='rounded-xl border border-rule bg-paper p-4'>
        <UserAvatarProfile
          name={`${profile.firstName} ${profile.lastName}`}
          email={profile.email}
          size='lg'
        />
      </div>

      {/* Editable identity section */}
      <div className='rounded-xl border border-rule bg-paper p-4'>
        <EditorShell
          editing={editing}
          onEdit={handleEdit}
          onCancel={handleCancel}
        >
          {!editing && (
            <div className='space-y-3'>
              <div>
                <p className='mb-1.5 text-xs text-ink-4'>First name</p>
                <p className='text-sm font-medium text-ink'>
                  {profile.firstName}
                </p>
              </div>
              <div>
                <p className='mb-1.5 text-xs text-ink-4'>Last name</p>
                <p className='text-sm font-medium text-ink'>
                  {profile.lastName}
                </p>
              </div>
            </div>
          )}
          {editing && (
            <div className='space-y-4'>
              <div>
                <p className='mb-1.5 text-xs text-ink-4'>First name</p>
                <Input
                  value={draft.firstName}
                  onChange={(e) =>
                    setDraft({ ...draft, firstName: e.target.value })
                  }
                  placeholder='First name'
                  disabled={updateMutation.isPending}
                />
              </div>
              <div>
                <p className='mb-1.5 text-xs text-ink-4'>Last name</p>
                <Input
                  value={draft.lastName}
                  onChange={(e) =>
                    setDraft({ ...draft, lastName: e.target.value })
                  }
                  placeholder='Last name'
                  disabled={updateMutation.isPending}
                />
              </div>
              <div className='flex gap-2 pt-2'>
                <Button
                  size='sm'
                  onClick={handleSave}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
              {updateMutation.isError && (
                <p className='text-xs text-risk'>
                  {updateMutation.error instanceof Error
                    ? updateMutation.error.message
                    : 'Failed to save changes'}
                </p>
              )}
            </div>
          )}
        </EditorShell>
      </div>

      {/* Read-only account info section */}
      <div className='rounded-xl border border-rule bg-paper p-4'>
        <h3 className='mb-4 text-sm font-semibold text-ink'>Account info</h3>
        <div className='space-y-3 divide-y divide-rule'>
          <div className='flex items-center justify-between'>
            <span className='text-xs text-ink-4'>Email</span>
            <span className='text-sm font-medium text-ink'>
              {profile.email}
            </span>
          </div>
          <div className='flex items-center justify-between py-3'>
            <span className='text-xs text-ink-4'>Role</span>
            <Badge
              variant={profile.role === 'ORG_ADMIN' ? 'success' : 'secondary'}
            >
              {profile.role === 'ORG_ADMIN' ? 'Administrator' : 'Member'}
            </Badge>
          </div>
          <div className='flex items-center justify-between pt-3'>
            <span className='text-xs text-ink-4'>Member since</span>
            <span className='text-sm font-medium text-ink'>
              {formatTimestamp(profile.createdAt)}
            </span>
          </div>
          <div className='flex items-center justify-between pt-3'>
            <span className='text-xs text-ink-4'>Organization</span>
            <span className='text-sm font-medium text-ink'>
              {profile.organization.name}
            </span>
          </div>
          {profile.userType && (
            <div className='flex items-center justify-between pt-3'>
              <span className='text-xs text-ink-4'>User type</span>
              <span className='text-sm font-medium text-ink'>
                {profile.userType}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
