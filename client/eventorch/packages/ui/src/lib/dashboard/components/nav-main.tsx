'use client';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@eventorch/ui/components/collapsible';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@eventorch/ui/components/sidebar';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '@eventorch/ui/lib/utils';
import Link from 'next/link';
import type { NavigationItem } from '@eventorch/ui/hooks/use-active-navigation';

export function NavMain({
  title,
  items,
}: {
  readonly title?: string;
  readonly items: readonly NavigationItem[];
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
        {items.map((item) => {
          const hasSubItems = Boolean(item.subItems?.length);
          const hasActiveSubItem =
            item.subItems?.some((subItem) => subItem.isActive) ?? false;
          const parentIsActive = Boolean(item.isActive || hasActiveSubItem);

          if (!hasSubItems) {
            return (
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
                        className="text-sidebar-foreground"
                        name={item.icon}
                        size={18}
                        variant={item.isActive ? 'Bulk' : 'Linear'}
                      />
                    ) : null}
                    <span>{item.name}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }

          return (
            <Collapsible
              asChild
              className="group/collapsible"
              defaultOpen={parentIsActive}
              key={item.name}
            >
              <SidebarMenuItem
                className={cn(
                  state === 'collapsed' && 'flex items-center justify-center'
                )}
              >
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton
                    className={cn(
                      'w-full cursor-pointer border-transparent p-5 transition-all duration-75 hover:bg-primary/10',
                      parentIsActive && 'border-primary bg-primary/30'
                    )}
                    isActive={parentIsActive}
                    type="button"
                  >
                    {item.icon ? (
                      <Icon
                        className="text-sidebar-foreground"
                        name={item.icon}
                        size={18}
                        variant={parentIsActive ? 'Bulk' : 'Linear'}
                      />
                    ) : null}
                    <span>{item.name}</span>
                    <Icon
                      className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90"
                      name="ChevronRight"
                      size={16}
                    />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.subItems?.map((subItem) => (
                      <SidebarMenuSubItem key={subItem.name}>
                        <SidebarMenuSubButton
                          asChild
                          className={cn(
                            'w-full transition-colors',
                            subItem.isActive &&
                              'bg-accent font-medium text-accent-foreground'
                          )}
                          isActive={subItem.isActive}
                        >
                          <Link href={subItem.url} onClick={handleNavigate}>
                            <span>{subItem.name}</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
