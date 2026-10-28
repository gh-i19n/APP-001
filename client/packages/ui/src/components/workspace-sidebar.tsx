"use client";

import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "../primitives/sidebar";
import { cn } from "../lib/utils";

export interface WorkspaceSidebarItem {
  readonly id: string;
  readonly href: string;
  readonly icon: AnyIconName;
  readonly label: string;
  readonly isActive: boolean;
  readonly ariaLabel?: string;
  readonly badge?: number;
  readonly badgeDescription?: string;
  readonly badgeTone?: "danger" | "neutral";
}

export interface WorkspaceSidebarGroup {
  readonly id: string;
  readonly label?: string;
  readonly heading?: string;
  readonly trailingLabel?: string;
  readonly items: readonly WorkspaceSidebarItem[];
  readonly emptyMessage?: string;
}

export interface WorkspaceSidebarProperties {
  readonly brand: ReactNode;
  readonly contextSwitcher?: ReactNode;
  readonly groups: readonly WorkspaceSidebarGroup[];
  readonly footer?: ReactNode;
}

/** Renders a data-driven workspace navigation sidebar with shared behavior. */
export function WorkspaceSidebar({
  brand,
  contextSwitcher,
  groups,
  footer,
}: WorkspaceSidebarProperties) {
  const sidebarState = useWorkspaceSidebarState();

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent className="gap-1 bg-sidebar p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
        <div className="flex h-10 w-full items-center px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          {brand}
        </div>
        {contextSwitcher ? (
          <div className="w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            {contextSwitcher}
          </div>
        ) : null}
        {groups.map((group) => (
          <SidebarGroup
            className="mt-3 p-0 group-data-[collapsible=icon]:mt-2"
            key={group.id}
          >
            {group.heading ? (
              <SidebarGroupLabel className="mb-1 flex items-baseline justify-between px-2 text-xs font-medium text-sidebar-foreground/55">
                <span className="group-data-[collapsible=icon]:hidden">
                  {group.heading}
                </span>
                {group.trailingLabel ? (
                  <span className="font-normal tabular-nums group-data-[collapsible=icon]:hidden">
                    {group.trailingLabel}
                  </span>
                ) : null}
              </SidebarGroupLabel>
            ) : group.label ? (
              <SidebarGroupLabel className="mb-1 px-2 text-xs font-medium text-sidebar-foreground/55">
                <span className="group-data-[collapsible=icon]:hidden">
                  {group.label}
                </span>
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent>
              {group.items.length ? (
                <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        asChild
                        isActive={item.isActive}
                        tooltip={item.label}
                        className={cn(
                          "text-sm",
                          item.isActive &&
                            "bg-sidebar-accent text-sidebar-accent-foreground",
                        )}
                      >
                        <Link
                          href={item.href}
                          aria-label={
                            item.ariaLabel ??
                            (item.badge !== undefined && item.badgeDescription
                              ? `${item.label}, ${item.badgeDescription}`
                              : item.label)
                          }
                          aria-current={item.isActive ? "page" : undefined}
                          className="group w-full"
                          onClick={() => {
                            if (sidebarState.isMobile)
                              sidebarState.closeMobileNavigation();
                          }}
                        >
                          <Icon
                            name={item.icon}
                            size={15}
                            className={cn(
                              "shrink-0",
                              item.isActive
                                ? "text-sidebar-primary"
                                : "text-sidebar-foreground/60",
                            )}
                          />
                          <span className="truncate group-data-[collapsible=icon]:hidden">
                            {item.label}
                          </span>
                        </Link>
                      </SidebarMenuButton>
                      {item.badge !== undefined ? (
                        <SidebarMenuBadge
                          aria-hidden="true"
                          className={cn(
                            "right-2 min-w-5 rounded-full border px-1.5 text-xs font-light",
                            item.badgeTone === "neutral"
                              ? "border-sidebar-border bg-sidebar text-sidebar-foreground"
                              : "border-danger bg-danger text-danger-foreground peer-data-[active=true]/menu-button:text-danger-foreground!",
                          )}
                        >
                          {item.badge > 99 ? "99+" : item.badge}
                        </SidebarMenuBadge>
                      ) : null}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              ) : group.emptyMessage ? (
                <p className="mt-2 px-2 text-sm text-sidebar-foreground/50 group-data-[collapsible=icon]:hidden">
                  {group.emptyMessage}
                </p>
              ) : null}
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      {footer ? (
        <SidebarFooter className="p-3 pt-0 group-data-[collapsible=icon]:hidden">
          {footer}
        </SidebarFooter>
      ) : null}
      <SidebarRail />
    </Sidebar>
  );
}

/** Owns the shared collapsible sidebar layout used by workspace screens. */
export function WorkspaceSidebarLayout({
  sidebar,
  children,
  className,
  contentClassName,
}: {
  readonly sidebar: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
}) {
  return (
    <SidebarProvider className={cn("bg-background text-foreground", className)}>
      {sidebar}
      <SidebarInset className={cn("min-w-0", contentClassName)}>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Shared sidebar toggle with the workspace's accessible default label. */
export function WorkspaceSidebarToggle({
  className,
}: {
  readonly className?: string;
}) {
  return (
    <SidebarTrigger
      aria-label="Toggle navigation"
      className={cn(
        "shrink-0 bg-surface-subtle text-foreground-muted hover:bg-surface-subtle hover:text-foreground",
        className,
      )}
    />
  );
}

/** Exposes only navigation state and the close action needed by workspace UI. */
export function useWorkspaceSidebarState() {
  const { isMobile, setOpenMobile, state } = useSidebar();
  return {
    collapsed: state === "collapsed",
    isMobile,
    closeMobileNavigation: () => setOpenMobile(false),
  };
}
