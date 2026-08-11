'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { Checkbox } from '@eventorch/ui/components/checkbox'
import { EmptyState } from '@eventorch/ui/components/empty-state'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import { Textarea } from '@eventorch/ui/components/textarea'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { useMemo, useState } from 'react'
import { feedback } from '@/lib/tools/feedback'
import {
  useAddPackageComment,
  useDeletePackageComment,
  useEditPackageComment,
  usePackageCollaboration,
} from '../../hooks/use-collaboration'
import type { EventTeamMemberResponse } from '../../types/corporate-planning'
import type {
  DeliveryPackage,
  PackageTeamMember,
} from '../../types/coordination-commercial'
import type {
  PackageActivityDto,
  PackageCommentDto,
} from '../../types/collaboration'

type FeedFilter = 'ALL' | 'DISCUSSION' | 'ACTIVITY'

interface PackageCollaborationPanelProps {
  readonly eventId: string
  readonly deliveryPackage: DeliveryPackage
  readonly eventTeam: readonly EventTeamMemberResponse[]
  readonly packageNames: ReadonlyMap<string, string>
  readonly currentUserId: string | null | undefined
  readonly canPost: boolean
}

interface DiscussionSubject {
  readonly type: string
  readonly id: string
  readonly label: string
}

type FeedItem =
  | { readonly kind: 'comment'; readonly at: string; readonly item: PackageCommentDto }
  | { readonly kind: 'activity'; readonly at: string; readonly item: PackageActivityDto }

/** Formats collaboration timestamps consistently without hiding the time. */
function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

/** Returns the event-team person linked to one package membership. */
function eventMemberForPackageMember(
  packageMember: PackageTeamMember,
  eventTeam: readonly EventTeamMemberResponse[],
): EventTeamMemberResponse | undefined {
  return eventTeam.find((member) => member.id === packageMember.teamMemberId)
}

/** Builds the selectable package and child-record subjects for discussion. */
function discussionSubjects(
  deliveryPackage: DeliveryPackage,
  packageNames: ReadonlyMap<string, string>,
): readonly DiscussionSubject[] {
  return [
    {
      type: 'DELIVERY_PACKAGE',
      id: deliveryPackage.id,
      label: 'Whole package',
    },
    ...deliveryPackage.tasks.map((task) => ({
      type: 'DELIVERY_PACKAGE_TASK',
      id: task.contextId,
      label: `Task · ${task.title}`,
    })),
    ...deliveryPackage.serviceEngagements.map((service) => ({
      type: 'SERVICE_ENGAGEMENT',
      id: service.id,
      label: `Service · ${service.name}`,
    })),
    ...deliveryPackage.deliverables.map((deliverable) => ({
      type: 'PACKAGE_DELIVERABLE',
      id: deliverable.id,
      label: `Output · ${deliverable.name}`,
    })),
    ...deliveryPackage.decisions.map((decision) => ({
      type: 'PACKAGE_DECISION',
      id: decision.id,
      label: `Decision · ${decision.title}`,
    })),
    ...deliveryPackage.dependencies.map((dependency) => {
      const otherPackageId =
        dependency.predecessorPackageId === deliveryPackage.id
          ? dependency.successorPackageId
          : dependency.predecessorPackageId
      const direction =
        dependency.predecessorPackageId === deliveryPackage.id
          ? 'Enables'
          : 'Waiting for'
      return {
        type: 'PACKAGE_DEPENDENCY',
        id: dependency.id,
        label: `Dependency · ${direction} ${packageNames.get(otherPackageId) ?? 'another package'}`,
      }
    }),
  ]
}

/**
 * Gives one package team a shared memory: human discussion remains contextual,
 * automatic activity stays factual, and neither can silently mutate lifecycle
 * records. Drafts are cleared only after a confirmed server save.
 */
export function PackageCollaborationPanel({
  eventId,
  deliveryPackage,
  eventTeam,
  packageNames,
  currentUserId,
  canPost,
}: PackageCollaborationPanelProps) {
  const collaboration = usePackageCollaboration(eventId, deliveryPackage.id)
  const addComment = useAddPackageComment(eventId, deliveryPackage.id)
  const editComment = useEditPackageComment(eventId, deliveryPackage.id)
  const deleteComment = useDeletePackageComment(eventId, deliveryPackage.id)
  const subjects = useMemo(
    () => discussionSubjects(deliveryPackage, packageNames),
    [deliveryPackage, packageNames],
  )
  const [filter, setFilter] = useState<FeedFilter>('ALL')
  const [subjectValue, setSubjectValue] = useState(
    `DELIVERY_PACKAGE:${deliveryPackage.id}`,
  )
  const [body, setBody] = useState('')
  const [mentionedMemberIds, setMentionedMemberIds] = useState<readonly string[]>([])
  const [replyToCommentId, setReplyToCommentId] = useState<string | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editBody, setEditBody] = useState('')
  const [commentToDelete, setCommentToDelete] = useState<PackageCommentDto | null>(null)
  const archived =
    deliveryPackage.lifecycleStatus === 'CANCELLED' ||
    deliveryPackage.lifecycleStatus === 'CLOSED'
  const canWrite = canPost && !archived
  const subjectByKey = new Map(
    subjects.map((subject) => [`${subject.type}:${subject.id}`, subject]),
  )
  const commentById = new Map(
    (collaboration.data?.comments ?? []).map((comment) => [comment.id, comment]),
  )
  const teamMemberById = new Map(
    deliveryPackage.packageTeam.map((member) => [member.id, member]),
  )
  const eventMemberByUserId = new Map(
    eventTeam
      .filter((member) => Boolean(member.userId))
      .map((member) => [member.userId as string, member]),
  )
  const feed = useMemo(() => {
    const comments: readonly FeedItem[] = (collaboration.data?.comments ?? []).map(
      (item) => ({ kind: 'comment', at: item.createdAt, item }),
    )
    const activity: readonly FeedItem[] = (collaboration.data?.activity ?? [])
      .filter((item) => !item.activityType.startsWith('PACKAGE_COMMENT_'))
      .map((item) => ({ kind: 'activity', at: item.createdAt, item }))
    return [...comments, ...activity]
      .filter((item) =>
        filter === 'ALL'
          ? true
          : filter === 'DISCUSSION'
            ? item.kind === 'comment'
            : item.kind === 'activity',
      )
      .sort((left, right) => right.at.localeCompare(left.at))
  }, [collaboration.data, filter])

  /** Toggles one exact package membership in the notification list. */
  function toggleMention(packageMemberId: string, checked: boolean) {
    setMentionedMemberIds((current) =>
      checked
        ? [...new Set([...current, packageMemberId])]
        : current.filter((id) => id !== packageMemberId),
    )
  }

  /** Posts the current draft and preserves every field when the request fails. */
  async function submitComment() {
    const subject = subjectByKey.get(subjectValue)
    if (!subject || !body.trim()) return
    try {
      await addComment.mutateAsync({
        contextType: subject.type,
        contextId: subject.id,
        replyToCommentId,
        body: body.trim(),
        mentionedPackageMemberIds: mentionedMemberIds,
      })
      setBody('')
      setMentionedMemberIds([])
      setReplyToCommentId(null)
      feedback.success('Discussion update posted')
    } catch (error) {
      feedback.error(
        error,
        'Unable to post this update. Your draft is still here so you can retry.',
      )
    }
  }

  /** Saves an inline correction and keeps the editor open on failure. */
  async function saveEdit(comment: PackageCommentDto) {
    if (!editBody.trim()) return
    try {
      await editComment.mutateAsync({
        commentId: comment.id,
        expectedVersion: comment.version,
        body: editBody.trim(),
      })
      setEditingCommentId(null)
      setEditBody('')
      feedback.success('Discussion update corrected')
    } catch (error) {
      feedback.error(
        error,
        'Unable to save the correction. Review the latest update and retry.',
      )
    }
  }

  /** Confirms removal, retaining the dialog if the server refuses the request. */
  async function confirmDelete() {
    if (!commentToDelete) return
    try {
      await deleteComment.mutateAsync({
        commentId: commentToDelete.id,
        expectedVersion: commentToDelete.version,
      })
      setCommentToDelete(null)
      feedback.success('Discussion update removed')
    } catch (error) {
      feedback.error(
        error,
        'Unable to remove this update. Review the latest version and retry.',
      )
    }
  }

  return (
    <section className={cn('space-y-5')}>
      <div
        className={cn(
          'flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between',
        )}
      >
        <div className={cn('max-w-2xl')}>
          <h3 className={cn('text-sm font-semibold text-foreground')}>
            Activity & discussion
          </h3>
          <p className={cn('mt-1 text-xs font-light')}>
            Discuss work in context. Formal status, acceptance, and decision
            changes still happen through their own controlled actions.
          </p>
        </div>
        <Select
          value={filter}
          onValueChange={(value) => setFilter(value as FeedFilter)}
        >
          <SelectTrigger className={cn('w-44')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='ALL'>Everything</SelectItem>
            <SelectItem value='DISCUSSION'>Discussion only</SelectItem>
            <SelectItem value='ACTIVITY'>Activity only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {archived ? (
        <InlineNotice
          tone='neutral'
          title='Read-only package history'
        >
          This package is archived. Its discussion and activity remain visible,
          but no new updates can be added.
        </InlineNotice>
      ) : !canPost ? (
        <InlineNotice
          tone='neutral'
          title='Discussion is read-only for your role'
        >
          Package participants can discuss delivery here. Observers can follow
          the retained history without posting.
        </InlineNotice>
      ) : null}

      {canWrite ? (
        <div className={cn('space-y-4 border-b border-border pb-5')}>
          <div className={cn('grid gap-3 sm:grid-cols-2')}>
            <div className={cn('space-y-1.5')}>
              <label
                className={cn('text-xs font-medium text-foreground')}
                htmlFor='package-discussion-subject'
              >
                Discuss
              </label>
              <Select value={subjectValue} onValueChange={setSubjectValue}>
                <SelectTrigger
                  className={cn('w-full')}
                  id='package-discussion-subject'
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem
                      key={`${subject.type}:${subject.id}`}
                      value={`${subject.type}:${subject.id}`}
                    >
                      {subject.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className={cn('space-y-1.5')}>
              <p className={cn('text-xs font-medium text-foreground')}>
                Notify package members
              </p>
              <div className={cn('flex flex-wrap gap-x-4 gap-y-2 pt-2')}>
                {deliveryPackage.packageTeam.map((packageMember) => {
                  const eventMember = eventMemberForPackageMember(
                    packageMember,
                    eventTeam,
                  )
                  const available = Boolean(eventMember?.userId)
                  return (
                    <label
                      className={cn(
                        'flex items-center gap-2 text-xs',
                        available
                          ? 'text-foreground'
                          : 'text-foreground-muted',
                      )}
                      key={packageMember.id}
                    >
                      <Checkbox
                        checked={mentionedMemberIds.includes(packageMember.id)}
                        disabled={!available}
                        onCheckedChange={(checked) =>
                          toggleMention(packageMember.id, checked === true)
                        }
                      />
                      {eventMember?.name ?? 'Unavailable member'}
                    </label>
                  )
                })}
              </div>
            </div>
          </div>

          {replyToCommentId ? (
            <InlineNotice
              tone='info'
              title='Replying to a discussion update'
            >
              <div className={cn('mt-1 flex items-start justify-between gap-3')}>
                <p className={cn('text-xs text-foreground-muted')}>
                  {commentById.get(replyToCommentId)?.body ??
                    'The original update is no longer visible.'}
                </p>
                <MainButton
                  size='sm'
                  variant='ghost'
                  onClick={() => setReplyToCommentId(null)}
                >
                  Cancel reply
                </MainButton>
              </div>
            </InlineNotice>
          ) : null}

          <div className={cn('space-y-2')}>
            <Textarea
              aria-label='Package discussion update'
              maxLength={5000}
              onChange={(event) => setBody(event.target.value)}
              placeholder='Add context, ask a question, or record a delivery update…'
              value={body}
            />
            <div className={cn('flex items-center justify-between gap-3')}>
              <p className={cn('text-xs text-foreground-muted')}>
                {body.length.toLocaleString()} / 5,000 characters
              </p>
              <MainButton
                isDisabled={!body.trim() || addComment.isPending}
                isLoading={addComment.isPending}
                size='sm'
                onClick={() => void submitComment()}
              >
                Post update
              </MainButton>
            </div>
          </div>
        </div>
      ) : null}

      {collaboration.isLoading ? (
        <p className={cn('py-8 text-center text-sm text-foreground-muted')}>
          Loading package history…
        </p>
      ) : collaboration.isError ? (
        <InlineNotice
          tone='risk'
          title='Package history could not be loaded'
        >
          <div className={cn('mt-1 flex items-start justify-between gap-3')}>
            <p className={cn('text-xs text-foreground-muted')}>
              Your work has not been changed. Retry when the connection is
              available.
            </p>
            <MainButton
              size='sm'
              variant='outline'
              onClick={() => void collaboration.refetch()}
            >
              Retry
            </MainButton>
          </div>
        </InlineNotice>
      ) : feed.length === 0 ? (
        <EmptyState
          icon={<Icon name='MessageNotif' size={20} />}
          title={filter === 'ALL' ? 'No package history yet' : `No ${filter.toLowerCase()} yet`}
          description='Delivery updates and factual lifecycle activity will collect here as the package team works.'
        />
      ) : (
        <ol className={cn('divide-y divide-rule')}>
          {feed.map((feedItem) => {
            if (feedItem.kind === 'activity') {
              const actor = feedItem.item.actorId
                ? eventMemberByUserId.get(feedItem.item.actorId)
                : undefined
              return (
                <li
                  className={cn('flex gap-3 py-4')}
                  key={`activity:${feedItem.item.id}`}
                >
                  <span
                    className={cn(
                      'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary',
                    )}
                  >
                    <Icon name='Clock' size={14} />
                  </span>
                  <div className={cn('min-w-0 flex-1')}>
                    <p className={cn('text-sm font-medium text-foreground')}>
                      {feedItem.item.summary}
                    </p>
                    <p className={cn('mt-1 text-xs text-foreground-muted')}>
                      {actor?.name ?? 'Eventorch'} ·{' '}
                      {formatTimestamp(feedItem.item.createdAt)}
                    </p>
                    {feedItem.item.detailsJson ? (
                      <p className={cn('mt-2 text-xs text-foreground-muted')}>
                        {feedItem.item.detailsJson}
                      </p>
                    ) : null}
                  </div>
                </li>
              )
            }

            const comment = feedItem.item
            const author = eventMemberByUserId.get(comment.authorId)
            const subject = subjectByKey.get(
              `${comment.contextType}:${comment.contextId}`,
            )
            const parent = comment.replyToCommentId
              ? commentById.get(comment.replyToCommentId)
              : undefined
            const isAuthor = comment.authorId === currentUserId
            const mentionedNames = comment.mentionedPackageMemberIds
              .map((id) => teamMemberById.get(id))
              .map((member) =>
                member
                  ? eventMemberForPackageMember(member, eventTeam)?.name
                  : undefined,
              )
              .filter((name): name is string => Boolean(name))
            return (
              <li
                className={cn('flex gap-3 py-4')}
                key={`comment:${comment.id}`}
              >
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full bg-surface-muted text-xs font-semibold text-foreground',
                  )}
                >
                  {author?.initials ?? '—'}
                </span>
                <div className={cn('min-w-0 flex-1')}>
                  <div
                    className={cn(
                      'flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between',
                    )}
                  >
                    <div>
                      <p className={cn('text-sm font-semibold text-foreground')}>
                        {author?.name ?? 'Package collaborator'}
                      </p>
                      <p className={cn('text-xs text-foreground-muted')}>
                        {subject?.label ?? 'Earlier package record'} ·{' '}
                        {formatTimestamp(comment.createdAt)}
                        {comment.editedAt ? ' · edited' : ''}
                      </p>
                    </div>
                    {isAuthor && canWrite && !comment.deletedAt ? (
                      <div className={cn('flex gap-1')}>
                        <MainButton
                          ariaLabel='Edit discussion update'
                          isIconOnly
                          icon={<Icon name='Pencil' size={13} />}
                          size='icon'
                          variant='ghost'
                          onClick={() => {
                            setEditingCommentId(comment.id)
                            setEditBody(comment.body ?? '')
                          }}
                        />
                        <MainButton
                          ariaLabel='Remove discussion update'
                          isIconOnly
                          icon={<Icon name='Trash2' size={13} />}
                          size='icon'
                          variant='ghost'
                          onClick={() => setCommentToDelete(comment)}
                        />
                      </div>
                    ) : null}
                  </div>

                  {parent ? (
                    <p
                      className={cn(
                        'mt-3 border-l-2 border-border pl-3 text-xs text-foreground-muted',
                      )}
                    >
                      Replying to: {parent.body ?? 'Removed discussion update'}
                    </p>
                  ) : null}

                  {editingCommentId === comment.id ? (
                    <div className={cn('mt-3 space-y-2')}>
                      <Textarea
                        aria-label='Edit discussion update'
                        maxLength={5000}
                        onChange={(event) => setEditBody(event.target.value)}
                        value={editBody}
                      />
                      <div className={cn('flex justify-end gap-2')}>
                        <MainButton
                          size='sm'
                          variant='ghost'
                          onClick={() => {
                            setEditingCommentId(null)
                            setEditBody('')
                          }}
                        >
                          Cancel
                        </MainButton>
                        <MainButton
                          isDisabled={!editBody.trim() || editComment.isPending}
                          isLoading={editComment.isPending}
                          size='sm'
                          onClick={() => void saveEdit(comment)}
                        >
                          Save correction
                        </MainButton>
                      </div>
                    </div>
                  ) : (
                    <p
                      className={cn(
                        'mt-3 whitespace-pre-wrap text-sm leading-relaxed',
                        comment.deletedAt
                          ? 'italic text-foreground-muted'
                          : 'text-foreground',
                      )}
                    >
                      {comment.deletedAt
                        ? 'This discussion update was removed by its author.'
                        : comment.body}
                    </p>
                  )}

                  {mentionedNames.length > 0 && !comment.deletedAt ? (
                    <p className={cn('mt-2 text-xs text-foreground-muted')}>
                      Notified: {mentionedNames.join(', ')}
                    </p>
                  ) : null}

                  {canWrite && !comment.deletedAt ? (
                    <MainButton
                      className={cn('mt-2 px-0')}
                      size='sm'
                      variant='link'
                      onClick={() => {
                        setReplyToCommentId(comment.id)
                        setSubjectValue(`${comment.contextType}:${comment.contextId}`)
                      }}
                    >
                      Reply
                    </MainButton>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <AppDialog
        open={Boolean(commentToDelete)}
        title='Remove discussion update?'
        description='The message text will no longer be visible, but the package history will retain that an update was removed.'
        onOpenChange={(open) => {
          if (!open && !deleteComment.isPending) setCommentToDelete(null)
        }}
      >
        <div className={cn('flex justify-end gap-2')}>
          <MainButton
            isDisabled={deleteComment.isPending}
            variant='ghost'
            onClick={() => setCommentToDelete(null)}
          >
            Keep update
          </MainButton>
          <MainButton
            isDisabled={deleteComment.isPending}
            isLoading={deleteComment.isPending}
            variant='destructive'
            onClick={() => void confirmDelete()}
          >
            Remove update
          </MainButton>
        </div>
      </AppDialog>
    </section>
  )
}
