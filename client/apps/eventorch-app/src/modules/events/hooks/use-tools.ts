"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ToolsService } from "../services/tools.service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ToolsService>(dependencies.TOOLS_SERVICE);

export function useTools(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.tools(eventId ?? ""),
    (service) => service.listTools(eventId!),
    { enabled: !!eventId },
  );
}

export function useActivateTool(eventId: string | undefined) {
  return useServiceMutation(
    (service, toolId: string) => service.activate(eventId!, toolId),
    {
      invalidateQueries: () => [queryKeyRegistry.planning.tools(eventId ?? "")],
    },
  );
}

export function useDeactivateTool(eventId: string | undefined) {
  return useServiceMutation(
    (service, toolId: string) => service.deactivate(eventId!, toolId),
    {
      invalidateQueries: () => [queryKeyRegistry.planning.tools(eventId ?? "")],
    },
  );
}
