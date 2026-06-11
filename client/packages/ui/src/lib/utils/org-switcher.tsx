"use client";

import { cn } from "@eventorch/ui/lib/utils";
import { Icon } from "./icons/icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Button } from "@eventorch/ui/components/button";
import { Avatar, AvatarFallback } from "@eventorch/ui/components/avatar";
import { formatInitials } from "@eventorch/ui/lib/utils";

interface OrgItem {
  id: string;
  name: string;
}

interface OrgSwitcherProps {
  organizations: OrgItem[];
  activeId: string;
  onSwitch: (org: OrgItem) => void;
  className?: string;
}

function OrgSwitcher({
  organizations,
  activeId,
  onSwitch,
  className,
}: OrgSwitcherProps) {
  const active = organizations.find((o) => o.id === activeId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          data-slot="org-switcher"
          className={cn(
            "flex h-10 w-full items-center justify-start gap-2 px-3",
            className,
          )}
        >
          <Avatar className="size-6">
            <AvatarFallback className="text-xs">
              {active ? formatInitials(active.name) : "?"}
            </AvatarFallback>
          </Avatar>
          <span className="flex-1 truncate text-left text-sm">
            {active?.name ?? "Select organization"}
          </span>
          <Icon
            name="ChevronsUpDown"
            size={14}
            className="ml-auto shrink-0 text-muted-foreground"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[--radix-dropdown-menu-trigger-width]"
      >
        {organizations.map((org) => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => onSwitch(org)}
            className="flex items-center gap-2"
          >
            <Avatar className="size-5">
              <AvatarFallback className="text-xs">
                {formatInitials(org.name)}
              </AvatarFallback>
            </Avatar>
            <span className="flex-1 truncate">{org.name}</span>
            {org.id === activeId && (
              <Icon name="Check" size={14} className="shrink-0 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { OrgSwitcher, type OrgSwitcherProps, type OrgItem };
