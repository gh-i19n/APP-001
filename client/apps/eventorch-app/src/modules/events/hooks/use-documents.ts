"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { DocumentsService } from "../services/documents.service";

const { useServiceQuery } = createServiceHooks<DocumentsService>(
  dependencies.DOCUMENTS_SERVICE,
);

export function useEventDocuments(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.documents(eventId ?? ""),
    (service) => service.list(eventId!),
    { enabled: !!eventId },
  );
}

export function useEventDocument(
  eventId: string | undefined,
  documentId: string | undefined,
) {
  return useServiceQuery(
    [...queryKeyRegistry.planning.documents(eventId ?? ""), documentId],
    (service) => service.getById(eventId!, documentId!),
    { enabled: !!eventId && !!documentId },
  );
}

export function useEventDocumentContent(
  eventId: string | undefined,
  documentId: string | undefined,
) {
  return useServiceQuery(
    [...queryKeyRegistry.planning.documents(eventId ?? ""), documentId, "content"],
    (service) => service.getContentBlob(eventId!, documentId!),
    { enabled: !!eventId && !!documentId, staleTime: 60_000 },
  );
}
