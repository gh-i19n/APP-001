'use client';

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@eventorch/ui/components/sidebar';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '@eventorch/ui/lib/utils';
import Link from 'next/link';
import type { NavigationItem } from '@eventorch/ui/hooks/use-active-navigation';

export function NavProjects({
  title,
  projects,
}: {
  readonly title?: string;
  readonly projects: readonly NavigationItem[];
}) {
  const { state, isMobile, setOpenMobile } = useSidebar();

  const handleNavigate = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <SidebarGroup className="px-0">
      {title ? (
        <SidebarGroupLabel className="mb-2 ml-5 font-light">
          {title}
        </SidebarGroupLabel>
      ) : null}
      <SidebarMenu className="gap-2">
        {projects.map((item) => (
          <SidebarMenuItem
            className={cn(
              'px-1',
              state === 'collapsed' && 'flex items-center justify-center'
            )}
            key={item.name}
          >
            <SidebarMenuButton
              asChild
              className={cn(
                'w-full cursor-pointer border-transparent p-5 transition-all duration-75 hover:bg-primary/10',
                item.isActive && 'border-primary bg-primary/30'
              )}
              isActive={item.isActive}
              tooltip={item.name}
            >
              <Link href={item.url} onClick={handleNavigate}>
                {item.icon ? (
                  <Icon
                    name={item.icon}
                    size={18}
                    variant={item.isActive ? 'Bulk' : 'Linear'}
                  />
                ) : null}
                <span>{item.name}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
