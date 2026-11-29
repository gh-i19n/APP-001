"use client";

import type { DocumentsService } from "@/features/documents/services/documents.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";

const { useServiceQuery } = createServiceHooks<DocumentsService>(
  dependencies.DOCUMENTS_SERVICE,
);

export function useEventDocuments(eventId: string | undefined) {
  return useServiceQuery(
    documentsQueryKeys.planning.documents(eventId ?? ""),
    (service) => service.list(eventId!),
    { enabled: !!eventId },
  );
}

export function useEventDocument(
  eventId: string | undefined,
  documentId: string | undefined,
) {
  return useServiceQuery(
    [...documentsQueryKeys.planning.documents(eventId ?? ""), documentId],
    (service) => service.getById(eventId!, documentId!),
    { enabled: !!eventId && !!documentId },
  );
}

export function useEventDocumentContent(
  eventId: string | undefined,
  documentId: string | undefined,
) {
  return useServiceQuery(
    [
      ...documentsQueryKeys.planning.documents(eventId ?? ""),
      documentId,
      "content",
    ],
    (service) => service.getContentBlob(eventId!, documentId!),
    { enabled: !!eventId && !!documentId, staleTime: 60_000 },
  );
}

import { documentsQueryKeys } from "@/features/documents/services/query-keys";
