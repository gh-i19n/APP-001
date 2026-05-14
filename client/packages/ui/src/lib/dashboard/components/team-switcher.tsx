'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@eventorch/ui/components/sidebar';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '@eventorch/ui/lib/utils';
import * as React from 'react';
import { Logo } from '../../logo';

export function TeamSwitcher({
  teams,
}: {
  readonly teams: readonly {
    readonly name: string;
    readonly logo?: React.ReactNode;
    readonly plan?: string;
  }[];
}) {
  const { isMobile, state } = useSidebar();
  const [activeTeamName, setActiveTeamName] = React.useState(
    teams[0]?.name ?? ''
  );

  React.useEffect(() => {
    if (!teams.length) {
      setActiveTeamName('');
      return;
    }

    setActiveTeamName((currentName) =>
      teams.some((team) => team.name === currentName)
        ? currentName
        : teams[0].name
    );
  }, [teams]);

  const activeTeam = React.useMemo(
    () => teams.find((team) => team.name === activeTeamName) ?? teams[0],
    [teams, activeTeamName]
  );

  if (!activeTeam) {
    return null;
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex items-center justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              className={cn(
                'flex items-center p-0 data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground focus:border-none! focus:ring-0!'
              )}
              size="lg"
            >
              <span className="w-[208px]">
                {activeTeam.logo ?? <Logo logo="/images/logo.png" />}
              </span>
              <span className={cn(state === 'collapsed' && 'hidden')}>
                <Icon name="ChevronsUpDown" size={12} />
              </span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-(--radix-dropdown-menu-trigger-width) rounded-lg lg:min-w-xs"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={38}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Teams
            </DropdownMenuLabel>
            {teams.map((team, index) => (
              <DropdownMenuItem
                className="gap-2 p-2"
                key={team.name}
                onClick={() => setActiveTeamName(team.name)}
              >
                <div className="flex size-6 items-center justify-center rounded-md border">
                  {team.logo ?? <Logo logo="/images/logo.png" />}
                </div>
                {team.name}
                <DropdownMenuShortcut>
                  {`⌘${index + 1}`}
                </DropdownMenuShortcut>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 p-2">
              <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                <Icon name="Plus" size={16} />
              </div>
              <div className="font-medium text-muted-foreground">Add team</div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
