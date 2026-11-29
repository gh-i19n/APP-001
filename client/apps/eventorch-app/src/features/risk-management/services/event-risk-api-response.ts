import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

export function unwrapRiskDecisionResponse<TData>(
  response: ApiResponse<TData> | undefined,
): TData {
  if (response?.status === "success" && response.data) return response.data;

  const details = (response?.errors ?? []).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const detail = entry as { path?: unknown; detail?: unknown };
    if (typeof detail.detail !== "string" || !detail.detail.trim()) return [];
    const field =
      detail.path === "reason"
        ? "Decision note"
        : typeof detail.path === "string" && detail.path.trim()
          ? detail.path
              .replace(/([a-z])([A-Z])/g, "$1 $2")
              .replace(/^./, (character) => character.toUpperCase())
          : null;
    const message =
      detail.path === "reason" && /must not be blank/i.test(detail.detail)
        ? "is required"
        : detail.detail;
    return [field ? `${field} ${message}.` : `${message}.`];
  });

  if (details.length) throw new Error(details.join(" "));
  throw new Error(
    response?.message === "Validation failed"
      ? "Could not record the decision. Check the required fields and try again."
      : (response?.message ?? "Unable to record the risk decision."),
  );
}
