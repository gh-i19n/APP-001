"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import { useTheme } from "next-themes";
import { cn } from "../utils";

export interface UserMenuLink {
  readonly label: string;
  readonly href: string;
  readonly icon?: AnyIconName;
}

export interface UserMenuProperties {
  /** Full name shown in the menu and used to derive initials. */
  readonly name: string;
  /** Optional email shown under the name. */
  readonly email?: string;
  /** Pre-computed initials. Derived from `name` when omitted. */
  readonly initials?: string;
  /** Invoked when the user selects "Log out". */
  readonly onLogout: () => void;
  /** Optional navigation links rendered above the log-out action. */
  readonly links?: readonly UserMenuLink[];
  /** Extra classes merged onto the avatar trigger button. */
  readonly className?: string;
  /** Show a theme toggle item in the dropdown. */
  readonly showThemeToggle?: boolean;
}

function deriveInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * Editorial top-bar avatar/profile menu: an initials avatar that opens a
 * dropdown showing the signed-in user and a log-out action. Presentational —
 * the host wires session data and the logout handler via props.
 */
export function UserMenu({
  name,
  email,
  initials,
  onLogout,
  links,
  className,
  showThemeToggle = false,
}: UserMenuProperties) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label="User menu"
          className={cn(
            "grid size-8 place-items-center rounded-full border border-rule bg-accent-tint text-xs font-semibold text-accent-ink shadow-sm transition-[background,border-color] duration-160 hover:border-accent/30 hover:bg-accent-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
            className,
          )}
          title={name}
          type="button"
        >
          {initials ?? deriveInitials(name)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-ink">{name}</span>
            {email ? (
              <span className="text-xs text-ink-4 font-normal">{email}</span>
            ) : null}
          </div>
        </DropdownMenuLabel>
        {links && links.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            {links.map((link) => (
              <DropdownMenuItem
                key={link.href}
                asChild
                className="min-h-10 rounded-md px-3"
              >
                <a href={link.href} className="cursor-pointer">
                  {link.icon ? <Icon name={link.icon} size={15} /> : null}
                  <span>{link.label}</span>
                </a>
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
        {showThemeToggle ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="min-h-10 cursor-pointer rounded-md px-3"
              onSelect={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <Icon
                name={resolvedTheme === "dark" ? "Sun" : "Moon"}
                size={15}
              />
              <span>
                {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
              </span>
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-10 cursor-pointer rounded-md px-3 text-risk"
          onSelect={() => onLogout()}
        >
          <Icon name="LogoutCurve" size={15} />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
