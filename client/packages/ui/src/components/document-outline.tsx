"use client";

import { useEffect, useState } from "react";
import { cn } from "../lib/utils";

export type DocumentOutlineTone = "default" | "ok" | "warn" | "risk";

export interface DocumentOutlineItem {
  /** The id of the section element this entry anchors to. */
  readonly id: string;
  readonly label: string;
  /** Health signal rendered as a dot beside the label. */
  readonly tone?: DocumentOutlineTone;
  /** Optional count rendered after the label (e.g. open items). */
  readonly count?: number;
}

interface DocumentOutlineProperties {
  readonly items: readonly DocumentOutlineItem[];
  readonly title?: string;
  readonly className?: string;
  /**
   * Observer band for the active section, as IntersectionObserver
   * rootMargin. The default treats the section crossing the upper third of
   * the viewport as active.
   */
  readonly rootMargin?: string;
}

const dotClassByTone: Record<DocumentOutlineTone, string> = {
  default: "bg-rule",
  ok: "bg-ok",
  warn: "bg-warn",
  risk: "bg-risk",
};

/**
 * Scroll-spy outline for a long structured document: anchors to section
 * elements by id, highlights the section in view, and carries per-section
 * health signals. Purely presentational — callers own section semantics.
 */
export function DocumentOutline({
  items,
  title = "On this page",
  className,
  rootMargin = "-15% 0px -75% 0px",
}: DocumentOutlineProperties) {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin },
    );

    for (const item of items) {
      const element = document.getElementById(item.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [items, rootMargin]);

  return (
    <nav aria-label={title} className={cn("min-w-0", className)}>
      <p className="m-0 mb-3 text-xs font-semibold uppercase tracking-widest text-ink-5">
        {title}
      </p>
      <ul className="m-0 list-none space-y-1 border-l border-rule p-0">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <li key={item.id}>
              <a
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "-ml-px flex items-center gap-2 border-l-2 py-1.5 pl-3 pr-2 text-sm transition-colors",
                  isActive
                    ? "border-accent font-medium text-ink"
                    : "border-transparent text-ink-4 hover:border-rule hover:text-ink",
                )}
                href={`#${item.id}`}
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    dotClassByTone[item.tone ?? "default"],
                  )}
                />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.count != null && item.count > 0 ? (
                  <span className="shrink-0 font-mono text-xs tabular-nums text-ink-5">
                    {item.count}
                  </span>
                ) : null}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
