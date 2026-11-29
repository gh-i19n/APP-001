import { Icon } from "@eventorch/icons";
import { cn } from "../lib/utils";

interface AiGeneratedMarkerProperties {
  readonly className?: string;
  readonly label?: string;
  readonly iconOnly?: boolean;
  readonly description?: string;
}

function AiGeneratedMarker({
  className,
  label = "AI augmented",
  iconOnly = false,
  description = "AI generated from the event brief and editable by the planning team",
}: AiGeneratedMarkerProperties) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted",
        className,
      )}
      title={description}
    >
      <Icon className="shrink-0 text-primary" name="LucideSparkles" size={14} />
      {iconOnly ? <span className="sr-only">{label}</span> : label}
    </span>
  );
}

export { AiGeneratedMarker };
