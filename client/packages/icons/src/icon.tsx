import type { ComponentType, SVGProps } from "react";
import { iconRegistry } from "./registry";
import type { AnyIconName } from "./types";
export interface IconProperties extends Omit<
  SVGProps<SVGSVGElement>,
  "name" | "color"
> {
  readonly name: AnyIconName;
  readonly size?: number;
  readonly color?: string;
  readonly strokeWidth?: number;
}
/** Resolves a typed drawing name while keeping every consumer independent of the icon vendor. */
export function Icon({
  name,
  size = 20,
  color = "currentColor",
  strokeWidth = 1.8,
  className,
  ...properties
}: IconProperties) {
  const registry = { ...iconRegistry.glyphs, ...iconRegistry.brand };
  const Drawing = registry[name] as
    | ComponentType<Record<string, unknown>>
    | undefined;
  if (!Drawing) throw new Error("Unknown interface icon: " + name);
  return (
    <Drawing
      size={size}
      color={color}
      stroke={strokeWidth}
      className={["shrink-0", className].filter(Boolean).join(" ")}
      aria-hidden={properties["aria-label"] ? undefined : true}
      {...properties}
    />
  );
}
