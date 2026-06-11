"use client";

import { useState, useEffect } from "react";
import { Icon } from "../lib/icons/icon";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeTimeLeft(startDate: string): TimeLeft | null {
  const target = new Date(startDate + "T00:00:00Z").getTime();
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
      <button
        type="button"
        aria-label={visible ? "Hide countdown" : "Show countdown"}
        className="inline-flex items-center text-ink-5 hover:text-ink-3 transition-colors duration-120"
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name={visible ? "Eye" : "EyeSlash"} size={13} />
      </button>
      {visible && (
        <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-rule bg-eo-card">
          {timeLeft ? (
            <span className="font-mono text-xs tabular-nums text-ink-3 leading-none">
              {timeLeft.days > 0 && (
                <>
                  <span className="font-semibold text-accent">
                    {timeLeft.days}d
                  </span>{" "}
                </>
              )}
              <span>{pad(timeLeft.hours)}</span>
              <span className="text-ink-5 mx-px">:</span>
              <span>{pad(timeLeft.minutes)}</span>
              <span className="text-ink-5 mx-px">:</span>
              <span>{pad(timeLeft.seconds)}</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-ok">Event day</span>
          )}
        </div>
      )}
    </div>
  );
}

export { CountdownTimer };
