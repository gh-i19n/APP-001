'use client'

import { Input } from '@eventorch/ui/components/input'
import { Label } from '@eventorch/ui/components/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@eventorch/ui/components/select'
import { MainButton } from '@eventorch/ui/lib/button'
import { cn } from '@eventorch/ui/lib/utils'
import { useState } from 'react'
import type { EventTeamMemberResponse } from '../../types/corporate-planning'
import type {
  PackageTeamMember,
  PackageTeamRole,
} from '../../types/coordination-commercial'
import { PACKAGE_TEAM_ROLE_LABELS } from './planner-language'

interface PackageTeamPanelProps {
  readonly packageTeam: readonly PackageTeamMember[]
  readonly eventTeam: readonly EventTeamMemberResponse[]
  readonly canManage: boolean
  readonly pending: boolean
  readonly onSave: (
    teamMemberId: string,
    role: PackageTeamRole,
    responsibility: string,
  ) => Promise<void>
}

const PACKAGE_ROLES: readonly PackageTeamRole[] = [
  'ACCOUNTABLE',
  'RESPONSIBLE',
  'CONTRIBUTOR',
  'REVIEWER',
  'OBSERVER',
]

/**
 * Shows the package's actual operating team and captures both authority and
 * responsibility before a person becomes eligible for package work.
 */
export function PackageTeamPanel({
  packageTeam,
  eventTeam,
  canManage,
  pending,
  onSave,
}: PackageTeamPanelProps) {
  const [teamMemberId, setTeamMemberId] = useState('')
  const [role, setRole] = useState<PackageTeamRole>('RESPONSIBLE')
  const [responsibility, setResponsibility] = useState('')
  const rows = packageTeam.map((packageMember) => ({
    packageMember,
    person: eventTeam.find((item) => item.id === packageMember.teamMemberId),
  }))

  /** Loads an existing membership for editing or starts a new package membership. */
  function selectPerson(nextTeamMemberId: string) {
    setTeamMemberId(nextTeamMemberId)
    const existing = packageTeam.find(
      (member) => member.teamMemberId === nextTeamMemberId,
    )
    setRole(existing?.role ?? 'RESPONSIBLE')
    setResponsibility(existing?.responsibility ?? '')
  }

  /**
   * Saves a complete package responsibility and clears the editor only after a
   * successful save. A failed save (for example, the server refusing to demote
   * a member who still owns open work) is swallowed here on purpose: the caller
   * has already reported it through the toast channel, and keeping the selected
   * person, role, and responsibility in place lets the planner fix the problem
   * and retry without re-entering everything. Catching also stops the rejected
   * promise from surfacing as an unhandled rejection in the console.
   */
  async function savePerson() {
    if (!teamMemberId || !responsibility.trim()) return
    try {
      await onSave(teamMemberId, role, responsibility.trim())
    } catch {
      return
    }
    setTeamMemberId('')
    setRole('RESPONSIBLE')
    setResponsibility('')
  }

  return (
    <section aria-label='Package delivery team' className={cn('mt-4 border-t border-border pt-4')}>
      <div className={cn('flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between')}>
        <div>
          <h3 className={cn('text-sm font-semibold text-foreground')}>Package delivery team</h3>
          <p className={cn('mt-1 max-w-2xl text-xs text-foreground-muted')}>
            Event-team membership makes someone available. Their package role and responsibility define what they can do here.
          </p>
        </div>
        <span className={cn('text-xs text-foreground-muted')}>
          {packageTeam.length} {packageTeam.length === 1 ? 'member' : 'members'}
        </span>
      </div>

      {rows.length ? (
        <ul className={cn('mt-3 divide-y divide-border rounded-lg bg-surface shadow-sm')}>
          {rows.map(({ packageMember, person }) => (
            <li className={cn('flex flex-col gap-1 px-3 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4')} key={packageMember.id}>
              <div className={cn('min-w-0')}>
                <p className={cn('m-0 truncate text-sm font-medium text-foreground')}>
                  {person?.name ?? 'Unknown team member'}
                </p>
                <p className={cn('m-0 mt-1 text-xs text-foreground-muted')}>
                  {packageMember.responsibility}
                </p>
              </div>
              <span className={cn('shrink-0 text-xs text-foreground-muted')}>
                {PACKAGE_TEAM_ROLE_LABELS[packageMember.role]}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={cn('mt-3 text-sm text-foreground-muted')}>
          No package team has been established yet.
        </p>
      )}

      {canManage ? (
        <div className={cn('mt-4 grid gap-3 rounded-lg bg-surface-subtle p-4')}>
          <div className={cn('grid gap-3 sm:grid-cols-2')}>
            <div className={cn('space-y-2')}>
              <Label>Person</Label>
              <Select value={teamMemberId} onValueChange={selectPerson}>
                <SelectTrigger className={cn('w-full')}>
                  <SelectValue placeholder='Choose from the event team' />
                </SelectTrigger>
                <SelectContent>
                  {eventTeam.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className={cn('space-y-2')}>
              <Label>Package authority</Label>
              <Select value={role} onValueChange={(value) => setRole(value as PackageTeamRole)}>
                <SelectTrigger className={cn('w-full')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PACKAGE_ROLES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {PACKAGE_TEAM_ROLE_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className={cn('space-y-2')}>
            <Label htmlFor='package-team-responsibility'>Responsibility in this package</Label>
            <Input
              id='package-team-responsibility'
              onChange={(event) => setResponsibility(event.target.value)}
              placeholder='For example: coordinates venue access, compliance, and site readiness'
              value={responsibility}
            />
          </div>
          <div className={cn('flex justify-end')}>
            <MainButton
              isDisabled={!teamMemberId || !responsibility.trim() || pending}
              onClick={() => void savePerson()}
              variant='outline'
            >
              {pending ? 'Saving…' : 'Save package responsibility'}
            </MainButton>
          </div>
        </div>
      ) : null}
    </section>
  )
}
