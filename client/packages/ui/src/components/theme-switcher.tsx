"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { useTheme } from "next-themes";
import { cn } from "../lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../primitives/dropdown-menu";

export interface ThemeSwitcherProperties {
  /** Classes merged onto the trigger button (e.g. `size-8` to match a navbar). */
  readonly className?: string;
}

export function ThemeSwitcher({ className }: ThemeSwitcherProperties = {}) {
  const { setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Change theme"
          title="Change theme"
          type="button"
          variant="outline"
          size="icon"
          className={cn("relative size-10", className)}
        >
          <Icon
            aria-hidden="true"
            name="Sun"
            size={16}
            className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0"
          />
          <Icon
            aria-hidden="true"
            name="Moon"
            size={16}
            className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
          />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme("light")}>
          Light
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          Dark
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("system")}>
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
