"use client";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@eventorch/ui/components/sidebar";
import { cn } from "@eventorch/ui/lib/utils";
import { AppSidebar } from "./sidebar/app-sidebar";
import type { AppSidebarProperties } from "./sidebar/app-sidebar";
import type { ReactNode } from "react";

export interface DashboardShellProperties {
  readonly children: ReactNode;
  readonly sidebar: AppSidebarProperties;
  readonly className?: string;
  readonly contentClassName?: string;
  readonly showSidebarTrigger?: boolean;
}

export function DashboardShell({
  children,
  sidebar,
  className,
  contentClassName,
  showSidebarTrigger = true,
}: DashboardShellProperties) {
  return (
    <SidebarProvider className={cn("bg-background text-foreground", className)}>
      <AppSidebar {...sidebar} />
      <SidebarInset className={cn("min-w-0", contentClassName)}>
        {showSidebarTrigger ? (
          <div className={cn("fixed left-4 top-4 z-40 md:hidden")}>
            <SidebarTrigger
              className={cn("border border-border bg-background")}
            />
          </div>
        ) : null}
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
