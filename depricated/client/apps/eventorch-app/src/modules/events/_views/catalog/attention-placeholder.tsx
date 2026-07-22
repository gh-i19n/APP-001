import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";

interface AttentionPlaceholderProps {
  readonly icon: AnyIconName;
  readonly title: string;
  readonly description: string;
}

/**
 * Placeholder for a portfolio-wide list that needs an org-scoped
 * aggregating endpoint (per-event data already exists; this view unions it
 * across events, which nothing serves yet). Frontend-only until that
 * endpoint lands — see the Eventorch design project's command-center note.
 */
export function AttentionPlaceholder({
  icon,
  title,
  description,
}: AttentionPlaceholderProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-rule bg-eo-card px-6 py-10 text-center">
      <Icon className="text-ink-6" name={icon} size={22} />
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="max-w-xs text-xs text-ink-4">{description}</p>
    </div>
  );
}
