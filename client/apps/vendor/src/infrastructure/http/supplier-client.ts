export class SupplierApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SupplierApiError";
  }
}

export async function supplierApi<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`/api/supplier/${path}`, {
    ...options,
    headers: {
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...options?.headers,
    },
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== "success") {
    throw new SupplierApiError(
      result?.message || "This request could not be completed.",
      response.status,
    );
  }
  return result.data as T;
}
