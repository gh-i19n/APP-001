const TOOL_PATHS: Record<string, (eventId: string) => string> = {
  BUDGET_BUILDER: (id) => `/events/${id}/coordination/budget`,
  RFP_BUILDER: (id) => `/events/${id}/coordination/vendors`,
};

export function getToolPath(toolId: string, eventId: string): string | null {
  return TOOL_PATHS[toolId]?.(eventId) ?? null;
}
