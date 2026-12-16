import type {
  BriefDraftView,
  BriefFieldEdit,
  BriefDraftImportReceipt,
} from "@eventorch/api/contracts/brief-authoring";

export class BriefBuilderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/brief-builder/${path}`, {
    cache: "no-store",
    ...init,
  });
  if (response.status === 204) return undefined as T;
  const result = (await response.json()) as {
    data?: T;
    message?: string;
    error?: string;
  };
  if (!response.ok)
    throw new BriefBuilderError(
      result.message ??
        result.error ??
        "The brief request could not be completed. Try again.",
      response.status,
    );
  return result.data as T;
}
const json = (body: unknown, key?: string): RequestInit => ({
  headers: {
    "Content-Type": "application/json",
    ...(key ? { "Idempotency-Key": key } : {}),
  },
  body: JSON.stringify(body),
});

export const briefBuilderService = {
  async create(
    intent: string,
    manual: boolean,
    key: string,
  ): Promise<BriefDraftView> {
    await request("session", { method: "POST" });
    return request("drafts", {
      method: "POST",
      ...json({ intent, manual }, key),
    });
  },
  get: (id: string) => request<BriefDraftView>(`drafts/${id}`),
  save: (id: string, revision: number, edits: readonly BriefFieldEdit[]) =>
    request<BriefDraftView>(`drafts/${id}`, {
      method: "PATCH",
      ...json({ revision, edits }),
    }),
  restore: (id: string, revision: number, restoreRevision: number) =>
    request<BriefDraftView>(`drafts/${id}`, {
      method: "PATCH",
      ...json({ revision, restoreRevision }),
    }),
  apply: (id: string, revision: number, proposalId: string) =>
    request<BriefDraftView>(`drafts/${id}`, {
      method: "PATCH",
      ...json({ revision, proposalId }),
    }),
  generate: (id: string, revision: number, instruction: string, key: string) =>
    request<BriefDraftView>(`drafts/${id}/generations`, {
      method: "POST",
      ...json({ revision, instruction }, key),
    }),
  cancel: (id: string, attempt: string) =>
    request<BriefDraftView>(`drafts/${id}/generations/${attempt}/cancel`, {
      method: "POST",
    }),
  dismiss: (id: string, attempt: string) =>
    request<BriefDraftView>(`drafts/${id}/generations/${attempt}/dismiss`, {
      method: "POST",
    }),
  delete: (id: string) => request<void>(`drafts/${id}`, { method: "DELETE" }),
  resolveImport: async (id: string) =>
    (await request<BriefDraftImportReceipt | null>(`imports/${id}`)) ?? null,
  import: (draftId: string, revision: number, key: string) =>
    request<BriefDraftImportReceipt>("imports", {
      method: "POST",
      ...json({ draftId, revision }, key),
    }),
  async export(
    id: string,
    revision: number,
    format: "pdf" | "docx" | "txt",
  ): Promise<Blob> {
    const response = await fetch(
      `/api/brief-builder/drafts/${id}/export?revision=${revision}&format=${format}`,
      { method: "POST", cache: "no-store" },
    );
    if (!response.ok) {
      const error = (await response.json()) as { message?: string };
      throw new BriefBuilderError(
        error.message ?? "The download failed. Your brief is unchanged.",
        response.status,
      );
    }
    return response.blob();
  },
};
