import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import * as React from "react";
import { cn } from "../lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../primitives/card";

interface AiSuggestionCardProperties {
  readonly title: string;
  readonly description?: string;
  readonly items?: React.ReactNode;
  readonly onApply: () => void;
  readonly onDismiss: () => void;
  readonly applyLabel?: string;
  readonly dismissLabel?: string;
  readonly isApplying?: boolean;
  readonly isDismissing?: boolean;
  readonly actionsEnabled?: boolean;
  readonly className?: string;
}

/**
 * Generic "AI drafted something, review and apply" card — an auto-effort,
 * human-approves pattern. Grounded in @eventorch/ui so any feature with an
 * AI-draft-then-apply flow can reuse it rather than building a one-off.
 */
export function AiSuggestionCard({
  title,
  description,
  items,
  onApply,
  onDismiss,
  applyLabel = "Apply",
  dismissLabel = "Dismiss",
  isApplying = false,
  isDismissing = false,
  actionsEnabled = true,
  className,
}: AiSuggestionCardProperties) {
  return (
    <Card
      className={cn(
        "gap-4 border border-primary/20! bg-primary-subtle/20 py-5",
        className,
      )}
    >
      <CardHeader>
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Icon name="LucideSparkles" size={14} />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-sm text-foreground">{title}</CardTitle>
            {description ? (
              <CardDescription className="mt-1 text-xs">
                {description}
              </CardDescription>
            ) : null}
          </div>
        </div>
      </CardHeader>
      {items ? <CardContent>{items}</CardContent> : null}
      <CardFooter className="gap-2">
        <Button
          disabled={!actionsEnabled || isApplying || isDismissing}
          onClick={onApply}
          size="sm"
          type="button"
          variant="primary"
        >
          {isApplying ? "Applying…" : applyLabel}
        </Button>
        <Button
          disabled={!actionsEnabled || isApplying || isDismissing}
          onClick={onDismiss}
          size="sm"
          type="button"
          variant="ghost"
        >
          {isDismissing ? "Dismissing…" : dismissLabel}
        </Button>
      </CardFooter>
    </Card>
  );
}
