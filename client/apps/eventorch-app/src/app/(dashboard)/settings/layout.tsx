import { DesignShell } from "@/features/event-workspace/components/design-shell";
import type { ReactNode } from "react";

/** Settings shares the standard event workspace chrome; only its content is route-specific. */
export default function SettingsLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return <DesignShell active="settings">{children}</DesignShell>;
}
