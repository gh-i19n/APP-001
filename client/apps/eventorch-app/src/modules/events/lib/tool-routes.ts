const TOOL_PATHS: Record<string, (eventId: string) => string> = {
  BUDGET_BUILDER: (id) => `/events/${id}/workspace/budget-builder`,
  RFP_BUILDER: (id) => `/events/${id}/workspace/rfp-builder`,
};

export function getToolPath(toolId: string, eventId: string): string | null {
  return TOOL_PATHS[toolId]?.(eventId) ?? null;
}
