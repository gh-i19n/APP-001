"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import Link from "next/link";
import type { EventPhase } from "../../../types/orchestration";
import {
  useActivatePhaseMutation,
  useCompletePhaseMutation,
} from "../../../hooks/use-planner-event";

interface PhaseChipProps {
  readonly label: string;
  readonly phase: EventPhase;
  readonly phaseState: "INACTIVE" | "ACTIVE" | "COMPLETED";
  readonly href: string | null;
  readonly eventId: string | undefined;
}

export function PhaseChip({
  label,
  phase,
  phaseState,
  href,
  eventId,
}: PhaseChipProps) {
  const activate = useActivatePhaseMutation();
  const complete = useCompletePhaseMutation();

  const isActive = phaseState === "ACTIVE";
  const isPast = phaseState === "COMPLETED";

  const colorClass = isActive
    ? "text-accent"
    : isPast
      ? "text-ok"
      : "text-ink-5";

  const chipContent = (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium ${colorClass}`}
    >
      {isActive && (
        <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
      )}
      {label}
    </span>
  );

  const hasActions = Boolean(eventId);

  if (!hasActions) {
    return href ? <Link href={href}>{chipContent}</Link> : chipContent;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-0.5 rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent hover:opacity-75 transition-opacity"
        >
          {chipContent}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        {href && (
          <>
            <DropdownMenuItem asChild>
              <Link href={href} className="cursor-pointer">
                Open {label}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {phaseState === "INACTIVE" && (
          <DropdownMenuItem
            disabled={activate.isPending}
            onSelect={() => activate.mutate({ eventId: eventId!, phase })}
          >
            Activate {label}
          </DropdownMenuItem>
        )}
        {phaseState === "ACTIVE" && (
          <DropdownMenuItem
            disabled={complete.isPending}
            onSelect={() => complete.mutate({ eventId: eventId!, phase })}
          >
            Mark {label} complete
          </DropdownMenuItem>
        )}
        {phaseState === "COMPLETED" && (
          <DropdownMenuItem
            disabled={activate.isPending}
            onSelect={() => activate.mutate({ eventId: eventId!, phase })}
          >
            Reactivate {label}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
