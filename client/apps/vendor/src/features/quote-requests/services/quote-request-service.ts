import { supplierApi } from "@/infrastructure/http/supplier-client";
import type { SupplierRequest } from "@/shared/supplier/types";
import {
  supplierProposalSchema,
  supplierRequestSchema,
} from "../schemas/quote-request-schema";
export const quoteRequestKeys = {
  all: ["supplier-requests"] as const,
  detail: (requestId: string) => ["supplier-request", requestId] as const,
};
export async function getQuoteRequest(
  requestId: string,
): Promise<SupplierRequest> {
  const response = await supplierApi<unknown>(
    "requests/" + encodeURIComponent(requestId),
  );
  const result = supplierRequestSchema.safeParse(response);
  if (!result.success)
    throw new Error(
      "This quote request could not be read. Try loading it again.",
    );
  return result.data;
}
export async function submitSupplierProposal(
  requestId: string,
  values: Record<string, unknown>,
) {
  const result = supplierProposalSchema.safeParse(values);
  if (!result.success)
    throw new Error(
      result.error.issues[0]?.message ?? "Check your quote and try again.",
    );
  return supplierApi<void>(
    "requests/" + encodeURIComponent(requestId) + "/proposal",
    { method: "POST", body: JSON.stringify(result.data) },
  );
}
export async function declineQuoteRequest(requestId: string) {
  return supplierApi<void>(
    "requests/" + encodeURIComponent(requestId) + "/decline",
    { method: "POST", body: "{}" },
  );
}
