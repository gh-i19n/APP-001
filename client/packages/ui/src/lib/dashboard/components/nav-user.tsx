'use client';

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@eventorch/ui/components/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@eventorch/ui/components/sidebar';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { formatInitials } from '@eventorch/ui/lib/utils';

export interface NavUserThemeController {
  readonly mode?: 'light' | 'dark' | 'system';
  readonly toggleTheme?: () => void;
}

export function NavUser({
  onLogout,
  theme,
  user,
}: {
  readonly onLogout?: () => void;
  readonly theme?: NavUserThemeController;
  readonly user: {
    readonly name: string;
    readonly email: string;
    readonly avatar?: string;
  };
}) {
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground focus:border-none! focus:ring-0!"
              size="lg"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage alt={user.name} src={user.avatar} />
                <AvatarFallback className="rounded-lg">
                  {formatInitials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <Icon className="ml-auto" name="ChevronsUpDown" size={16} />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={38}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage alt={user.name} src={user.avatar} />
                  <AvatarFallback className="rounded-lg">
                    {formatInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{user.name}</span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem>
                <Icon name="CheckCircle2" size={16} />
                Account
              </DropdownMenuItem>
              {theme?.toggleTheme ? (
                <DropdownMenuItem onClick={theme.toggleTheme}>
                  <Icon name="Monitor" size={16} />
                  {theme.mode === 'light' ? 'Dark Mode' : 'Light Mode'}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem>
                <Icon name="Notification" size={16} />
                Notifications
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onLogout}>
              <Icon name="LogoutCurve" size={16} />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
