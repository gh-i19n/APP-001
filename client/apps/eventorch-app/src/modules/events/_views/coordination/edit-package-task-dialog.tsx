'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { Input } from '@eventorch/ui/components/input'
import { MainButton } from '@eventorch/ui/lib/button'
import { DatePicker } from '@eventorch/ui/lib/inputs'
import { Textarea } from '@eventorch/ui/components/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import { useEffect, useState } from 'react'
import { feedback } from '@/lib/tools/feedback'
import { useUpdateTask } from '../../hooks/use-collaboration'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import type { PackageTask } from '../../types/coordination-commercial'
import type { PackageMemberOption } from './package-team-options'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import {
  formatEventWindowDate,
  isOutsideEventWindow,
} from './package-readiness-action'

interface EditPackageTaskDialogProps {
  readonly eventId: string
  readonly task: PackageTask | null
  readonly taskAssignees: readonly PackageMemberOption[]
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

/** Edits the shared package Task record while keeping the package workspace in context. */
export function EditPackageTaskDialog({
  eventId,
  task,
  taskAssignees,
  open,
  onOpenChange,
}: EditPackageTaskDialogProps) {
  const updateTask = useUpdateTask(eventId)
  const authorization = useEventAuthorization(eventId)
  const eventStart = authorization.data?.startDate ?? null
  const eventEnd = authorization.data?.endDate ?? null
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [assignedPackageMemberId, setAssignedPackageMemberId] = useState('__none__')

  const dueOutsideEventWindow =
    eventStart !== null &&
    eventEnd !== null &&
    isOutsideEventWindow(dueDate, eventStart, eventEnd)

  useEffect(() => {
    if (!task) return
    setTitle(task.title)
    setDescription(task.description ?? '')
    setDueDate(task.dueDate ?? '')
    setAssignedPackageMemberId(task.assignedPackageMemberId ?? '__none__')
  }, [task])

  /** Saves package-task details and keeps the dialog open when the server rejects them. */
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!task || !title.trim()) return
    updateTask.mutate(
      {
        taskId: task.id,
        expectedVersion: task.version,
        title: title.trim(),
        description: description.trim() || null,
        dueDate: dueDate || null,
        clearDueDate: !dueDate,
        assignedPackageMemberId:
          assignedPackageMemberId === '__none__'
            ? null
            : assignedPackageMemberId,
        clearAssignedTo: assignedPackageMemberId === '__none__',
      },
      {
        onSuccess: () => {
          onOpenChange(false)
          feedback.success('Task updated')
        },
        onError: (error) => feedback.error(error, 'Unable to update task.'),
      },
    )
  }

  return (
    <AppDialog onOpenChange={onOpenChange} open={open} title='Edit task'>
      <form className='space-y-4' onSubmit={save}>
        <div className='space-y-2'>
          <label className='text-sm text-foreground-muted' htmlFor='package-task-title'>
            Task title
          </label>
          <Input
            id='package-task-title'
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </div>
        <div className='space-y-2'>
          <label className='text-sm text-foreground-muted' htmlFor='package-task-description'>
            What does done look like?
          </label>
          <Textarea
            id='package-task-description'
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        </div>
        <div className='grid gap-4 sm:grid-cols-2'>
          <div className='space-y-2'>
            <label className='text-sm text-foreground-muted'>Assignee</label>
            <Select
              onValueChange={setAssignedPackageMemberId}
              value={assignedPackageMemberId}
            >
              <SelectTrigger className='w-full'>
                <SelectValue placeholder='Unassigned' />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='__none__'>Unassigned</SelectItem>
                {taskAssignees.map((assignee) => (
                  <SelectItem
                    key={assignee.packageMemberId}
                    value={assignee.packageMemberId}
                  >
                    {assignee.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-2'>
            <label className='text-sm text-foreground-muted'>Due date</label>
            <DatePicker onChange={setDueDate} placeholder='Select due date' value={dueDate} />
            {dueOutsideEventWindow && eventStart && eventEnd ? (
              <InlineNotice title='Outside the event window' tone='warn'>
                {`This due date falls outside the event (${formatEventWindowDate(eventStart)} – ${formatEventWindowDate(eventEnd)}). It can still be saved, but confirm the date is intentional.`}
              </InlineNotice>
            ) : null}
          </div>
        </div>
        <div className='flex justify-end gap-2'>
          <MainButton onClick={() => onOpenChange(false)} type='button' variant='outline'>
            Cancel
          </MainButton>
          <MainButton
            disabled={!title.trim() || updateTask.isPending}
            type='submit'
            variant='primary'
          >
            {updateTask.isPending ? 'Saving…' : 'Save changes'}
          </MainButton>
        </div>
      </form>
    </AppDialog>
  )
}
