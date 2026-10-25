"use client";

import {
  useChangeEventStatusMutation,
  useDeleteEventMutation,
} from "@/features/event-workspace/hooks/use-planner-event";

import { feedback } from "@/infrastructure/services/feedback";
import type {
  EventPermission,
  EventStatus,
} from "@eventorch/api/contracts/orchestration";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import {
  ActionButton,
  ActionButton as Button,
} from "@eventorch/ui/components/action-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eventorch/ui/primitives/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/primitives/dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { useState } from "react";

type EventAction = "close" | "cancel" | "delete";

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
    case "PLANNING":
      return {
        action: "close",
        triggerLabel: "Close event",
        title: "Close event",
        description: (name) =>
          `Close "${name}" first to stop active planning. Its operational data will remain available until you choose Delete event from the cancelled event record.`,
        confirmText: "Close event",
        icon: "CloseCircle",
      };
    case "COMPLETED":
      return {
        action: "delete",
        triggerLabel: "Delete event",
        title: "Delete event",
        description: (name) =>
          `"${name}" is completed and cannot be closed again. Delete it permanently to remove its operational data and retain only the required audit evidence.`,
        confirmText: "Delete event",
        icon: "Trash",
      };
    case "COORDINATION":
    case "EXECUTION":
      return {
        action: "cancel",
        triggerLabel: "Cancel event",
        title: "Cancel event",
        description: (name) =>
          `Are you sure you want to cancel "${name}"? The event will be marked as cancelled and cannot be restarted.`,
        confirmText: "Cancel event",
        icon: "CloseCircle",
      };
    case "CANCELLED":
      return {
        action: "delete",
        triggerLabel: "Delete event",
        title: "Delete event",
        description: (name) =>
          `Are you sure you want to permanently delete "${name}"? This action cannot be undone and all associated data will be removed.`,
        confirmText: "Delete event",
        icon: "Trash",
      };
  }
}

interface DeleteEventDialogProps {
  readonly eventId: string;
  readonly eventName: string;
  readonly status: EventStatus;
  readonly permissions: readonly EventPermission[];
}

/** Explains the safe close-then-delete lifecycle before executing the action. */
export function DeleteEventDialog({
  eventId,
  eventName,
  status,
  permissions,
}: DeleteEventDialogProps) {
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteEventMutation();
  const changeStatusMutation = useChangeEventStatusMutation();
  const config = getActionConfig(status);
  const [dialogOpen, setDialogOpen] = useState(false);

  const isLoading = deleteMutation.isPending || changeStatusMutation.isPending;
  const isAllowed =
    config.action === "delete"
      ? permissions.includes("MANAGE_TEAM")
      : permissions.includes("APPROVE_PLAN");

  const handleConfirm = async (event: MouseEvent<HTMLButtonElement>) => {
    // Keep the confirmation open until the server confirms the transition.
    event.preventDefault();
    if (isLoading) return;
    try {
      if (config.action === "delete") {
        await deleteMutation.mutateAsync(eventId);
      } else {
        await changeStatusMutation.mutateAsync({
          eventId,
          newStatus: "CANCELLED",
        });
      }
      setDialogOpen(false);
      feedback.success(
        config.action === "delete" ? "Event deleted" : "Event cancelled",
      );
    } catch (error) {
      feedback.error(
        error,
        "The event action could not be completed. Please try again.",
      );
      await queryClient.invalidateQueries({
        queryKey: eventCatalogQueryKeys.events.all,
      });
    }
  };

  if (!isAllowed) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={`More actions for ${eventName}`}
            className="size-9 text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground"
            size="icon"
            type="button"
            variant="ghost"
          >
            <Icon name="MoreHorizontal" size={16} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={4}>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              setDialogOpen(true);
            }}
            variant="destructive"
          >
            <Icon name={config.icon} size={14} />
            {config.triggerLabel}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        onOpenChange={(open) => {
          if (!isLoading) setDialogOpen(open);
        }}
        open={dialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{config.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {config.description(eventName)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction asChild>
              <ActionButton
                type="button"
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isLoading}
                onClick={(event) => void handleConfirm(event)}
              >
                {isLoading ? "Processing…" : config.confirmText}
              </ActionButton>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

import { eventCatalogQueryKeys } from "@/features/event-catalog/services/query-keys";
