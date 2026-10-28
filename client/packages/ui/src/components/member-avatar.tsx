"use client";

import { Avatar, AvatarFallback, AvatarImage } from "../primitives/avatar";
import { cn } from "../lib/utils";

function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase();
}

/** Person avatar with deterministic initials, accessible naming, and shared sizing. */
export function MemberAvatar({
  name,
  src,
  initials,
  size = "md",
  className,
  fallbackClassName,
  decorative = false,
}: {
  readonly name: string;
  readonly src?: string | null;
  readonly initials?: string;
  readonly size?: "sm" | "md" | "lg";
  readonly className?: string;
  readonly fallbackClassName?: string;
  readonly decorative?: boolean;
}) {
  const sizeClasses = {
    sm: "size-7 text-[10px]",
    md: "size-8 text-xs",
    lg: "size-10 text-sm",
  };
  return (
    <Avatar
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(sizeClasses[size], className)}
    >
      {src ? <AvatarImage alt={decorative ? "" : name} src={src} /> : null}
      <AvatarFallback
        className={cn("font-medium text-foreground-muted", fallbackClassName)}
      >
        {initials ?? initialsFor(name)}
      </AvatarFallback>
    </Avatar>
  );
}
