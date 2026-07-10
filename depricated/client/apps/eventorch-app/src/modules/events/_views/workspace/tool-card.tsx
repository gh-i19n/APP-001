"use client";

import Link from "next/link";
import { Switch } from "@eventorch/ui/components/switch";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventToolView } from "../../types/tools";

interface ToolCardProperties {
  readonly tool: EventToolView;
  readonly onToggle: (active: boolean) => void;
  readonly isPending?: boolean;
  readonly href?: string | null;
}

export function ToolCard({
  tool,
  onToggle,
  isPending = false,
  href,
}: ToolCardProperties) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-rule bg-eo-card px-4 py-3.5 transition-colors hover:bg-paper-2">
      <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md border border-rule bg-paper text-ink-4">
        <Icon name="Settings" size={14} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-ink">
            {tool.displayName}
          </span>
          <Switch
            checked={tool.active}
            disabled={isPending}
            onCheckedChange={onToggle}
            aria-label={
              tool.active
                ? `Deactivate ${tool.displayName}`
                : `Activate ${tool.displayName}`
            }
          />
        </div>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-4">
          {tool.description}
        </p>
        {tool.active && href ? (
          <Link
            href={href}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            Open
            <Icon name="ArrowRight" size={10} />
          </Link>
        ) : tool.active ? (
          <span className="mt-1.5 inline-flex items-center gap-1 text-xs text-ink-5">
            <Icon name="CheckCircle" size={10} />
            Active
          </span>
        ) : null}
      </div>
    </div>
  );
}
