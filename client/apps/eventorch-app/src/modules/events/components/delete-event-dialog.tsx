'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@eventorch/ui/components/alert-dialog';
import { Button } from '@eventorch/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu';
import { MainButton } from '@eventorch/ui/lib/button/index';
import type { AnyIconName } from '@eventorch/ui/lib/icons/types';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useState } from 'react';
import {
  useChangeEventStatusMutation,
  useDeleteEventMutation,
} from '../hooks/use-planner-event';
import type { EventStatus } from '../types/orchestration';

type EventAction = 'close' | 'cancel' | 'delete';

interface ActionConfig {
  readonly action: EventAction;
  readonly triggerLabel: string;
  readonly title: string;
  readonly description: (name: string) => string;
  readonly confirmText: string;
  readonly icon: AnyIconName;
}

function getActionConfig(status: EventStatus): ActionConfig {
  switch (status) {
    case 'PLANNING':
      return {
        action: 'close',
        triggerLabel: 'Close event',
        title: 'Close event',
        description: (name) =>
          `Close "${name}" first to stop active planning. Its operational data will remain available until you choose Delete event from the cancelled event record.`,
        confirmText: 'Close event',
        icon: 'CloseCircle',
      };
    case 'COMPLETED':
      return {
        action: 'delete',
        triggerLabel: 'Delete event',
        title: 'Delete event',
        description: (name) =>
          `"${name}" is completed and cannot be closed again. Delete it permanently to remove its operational data and retain only the required audit evidence.`,
        confirmText: 'Delete event',
        icon: 'Trash',
      };
    case 'COORDINATION':
    case 'EXECUTION':
      return {
        action: 'cancel',
        triggerLabel: 'Cancel event',
        title: 'Cancel event',
        description: (name) =>
          `Are you sure you want to cancel "${name}"? The event will be marked as cancelled and cannot be restarted.`,
        confirmText: 'Cancel event',
        icon: 'CloseCircle',
      };
    case 'CANCELLED':
      return {
        action: 'delete',
        triggerLabel: 'Delete event',
        title: 'Delete event',
        description: (name) =>
          `Are you sure you want to permanently delete "${name}"? This action cannot be undone and all associated data will be removed.`,
        confirmText: 'Delete event',
        icon: 'Trash',
      };
  }
}

interface DeleteEventDialogProps {
  readonly eventId: string;
  readonly eventName: string;
  readonly status: EventStatus;
}

/** Explains the safe close-then-delete lifecycle before executing the action. */
export function DeleteEventDialog({
  eventId,
  eventName,
  status,
}: DeleteEventDialogProps) {
  const deleteMutation = useDeleteEventMutation();
  const changeStatusMutation = useChangeEventStatusMutation();
  const config = getActionConfig(status);
  const [dialogOpen, setDialogOpen] = useState(false);

  const isLoading = deleteMutation.isPending || changeStatusMutation.isPending;

  const handleConfirm = () => {
    // Closing and cancelling are lifecycle transitions; only the explicit
    // Delete event action should call the destructive deletion endpoint.
    if (config.action === 'close' || config.action === 'cancel') {
      changeStatusMutation.mutate({ eventId, newStatus: 'CANCELLED' });
    } else {
      deleteMutation.mutate(eventId);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={`More actions for ${eventName}`}
            className='size-9 text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground'
            size='icon'
            type='button'
            variant='ghost'
          >
            <Icon name='MoreHorizontal' size={16} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' sideOffset={4}>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              setDialogOpen(true)
            }}
            variant='destructive'
          >
            <Icon name={config.icon} size={14} />
            {config.triggerLabel}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog onOpenChange={setDialogOpen} open={dialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{config.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {config.description(eventName)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction asChild>
              <MainButton
                className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
                disabled={isLoading}
                onClick={handleConfirm}
              >
                {isLoading ? 'Processing…' : config.confirmText}
              </MainButton>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
