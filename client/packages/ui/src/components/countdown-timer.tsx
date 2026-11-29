"use client";

import { Icon } from "@eventorch/icons";
import { useEffect, useState } from "react";
import { calendarDateToLocalDate } from "../lib/utils/date-time";
import { ActionButton } from "./action-button";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeTimeLeft(startDate: string): TimeLeft | null {
  const localStartDate = calendarDateToLocalDate(startDate);
  if (!localStartDate) return null;
  const target = localStartDate.getTime();
  const diff = target - Date.now();
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

interface CountdownTimerProps {
  readonly startDate: string | null;
}

/**
 * Shows a live days:hours:minutes:seconds countdown to `startDate`, ticking
 * every second, with a toggle button so the user can hide the numbers (e.g.
 * to reduce visual noise) while keeping the countdown running underneath.
 * Renders nothing if there's no start date, and shows "Event day" once the
 * countdown reaches zero.
 */
function CountdownTimer({ startDate }: CountdownTimerProps) {
  const [visible, setVisible] = useState(true);
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(
    startDate ? computeTimeLeft(startDate) : null,
  );

  useEffect(() => {
    if (!startDate) return;
    setTimeLeft(computeTimeLeft(startDate));
    const id = setInterval(() => setTimeLeft(computeTimeLeft(startDate)), 1000);
    return () => clearInterval(id);
  }, [startDate]);

  if (!startDate) return null;

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <ActionButton
        type="button"
        variant="ghost"
        size="icon"
        ariaLabel={visible ? "Hide countdown" : "Show countdown"}
        className="inline-flex items-center h-auto w-auto p-0 text-foreground-muted hover:text-foreground-muted transition-colors duration-120"
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name={visible ? "Eye" : "EyeSlash"} size={13} />
      </ActionButton>
      {visible && (
        <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border bg-surface">
          {timeLeft ? (
            <span className="font-mono text-xs tabular-nums text-foreground-muted leading-none">
              {timeLeft.days > 0 && (
                <>
                  <span className="font-semibold text-primary">
                    {timeLeft.days}d
                  </span>{" "}
                </>
              )}
              <span>{pad(timeLeft.hours)}</span>
              <span className="text-foreground-muted mx-px">:</span>
              <span>{pad(timeLeft.minutes)}</span>
              <span className="text-foreground-muted mx-px">:</span>
              <span>{pad(timeLeft.seconds)}</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-success">Event day</span>
          )}
        </div>
      )}
    </div>
  );
}

export { CountdownTimer };
