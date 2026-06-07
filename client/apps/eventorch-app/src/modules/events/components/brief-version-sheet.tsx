"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@eventorch/ui/components/sheet";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useBriefVersions } from "../hooks/use-planner-event";
import type { BriefVersionDto } from "../types/orchestration";
import { useState } from "react";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export interface BriefVersionSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly eventId: string;
}

export function BriefVersionSheet({ open, onOpenChange, eventId }: BriefVersionSheetProps) {
  const { data: versions } = useBriefVersions(eventId);
  const [leftIdx, setLeftIdx] = useState<number | null>(null);
  const [rightIdx, setRightIdx] = useState<number | null>(null);

  const items = versions ?? [];
  const left = leftIdx !== null ? items[leftIdx] : null;
  const right = rightIdx !== null ? items[rightIdx] : null;

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="w-[720px] max-w-[100vw] sm:max-w-[720px] gap-0 bg-paper border-rule p-0 shadow-sh-3 flex flex-col" side="right">
        <div className="shrink-0 pt-[34px] pb-6 px-7 border-b border-rule bg-paper">
          <SheetTitle className="font-serif text-[24px] font-medium text-ink">Brief versions</SheetTitle>
          <SheetDescription className="text-[13px] leading-[1.5] text-ink-4 mt-1">
            {items.length} version{items.length !== 1 ? "s" : ""} recorded.
            Select two versions below to compare side-by-side.
          </SheetDescription>
        </div>

        <div className="flex-1 overflow-y-auto px-7 py-5 space-y-4">
          {items.length === 0 ? (
            <p className="text-ink-4 text-[13px]">No versions recorded yet.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                {(["left", "right"] as const).map((side) => (
                  <div key={side}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-4 mb-2">
                      {side === "left" ? "Version A" : "Version B"}
                    </p>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {items.map((v: BriefVersionDto, i: number) => (
                        <button
                          className={`w-full text-left px-3 py-2 rounded-md text-[13px] transition-colors ${
                            (side === "left" ? leftIdx : rightIdx) === i
                              ? "bg-accent-tint text-accent-ink"
                              : "bg-eo-card border border-rule text-ink hover:bg-paper-2"
                          }`}
                          key={v.id}
                          onClick={() => (side === "left" ? setLeftIdx(i) : setRightIdx(i))}
                          type="button"
                        >
                          <span className="font-medium">v{v.versionNumber}</span>
                          <span className="ml-2 text-ink-4">{formatTime(v.createdAt)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {(left || right) ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-4 mb-1.5">
                      {left ? `v${left.versionNumber} — ${formatTime(left.createdAt)}` : "No selection"}
                    </p>
                    <pre className="whitespace-pre-wrap text-[13px] leading-[1.5] text-ink-3 bg-eo-card border border-rule rounded-md p-3 max-h-96 overflow-y-auto">
                      {left?.rawText ?? "—"}
                    </pre>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-4 mb-1.5">
                      {right ? `v${right.versionNumber} — ${formatTime(right.createdAt)}` : "No selection"}
                    </p>
                    <pre className="whitespace-pre-wrap text-[13px] leading-[1.5] text-ink-3 bg-eo-card border border-rule rounded-md p-3 max-h-96 overflow-y-auto">
                      {right?.rawText ?? "—"}
                    </pre>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
