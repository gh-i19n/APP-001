import type { ReactNode } from 'react'
import { DesignShell } from '@/modules/events/_views/dashboards/shared/design-shell'

/** Settings shares the standard event workspace chrome; only its content is route-specific. */
export default function SettingsLayout({
  children,
}: {
  readonly children: ReactNode
}) {
  return <DesignShell active='settings'>{children}</DesignShell>
}
