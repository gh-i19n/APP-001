import { Icon } from "../lib/icons/icon";
import { cn } from "../lib/utils";

interface AiGeneratedMarkerProperties {
  readonly className?: string;
  readonly label?: string;
  readonly iconOnly?: boolean;
}

function AiGeneratedMarker({
  className,
  label = "AI augmented",
  iconOnly = false,
}: AiGeneratedMarkerProperties) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted",
        className,
      )}
      title="AI generated from the event brief and editable by the planning team"
    >
      <Icon className="shrink-0 text-primary" name="LucideSparkles" size={14} />
      {iconOnly ? <span className="sr-only">{label}</span> : label}
    </span>
  );
}

export { AiGeneratedMarker };
