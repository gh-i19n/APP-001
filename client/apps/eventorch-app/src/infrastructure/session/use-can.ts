"use client";

import { useSession } from "@/infrastructure/session/hooks";

/**
 * Claims-based UI gating for the ACTIVE organization. Reads the org-level
 * claims the backend resolved for this session — the server still re-checks
 * every request, so this only decides what to *show*.
 *
 * Example: const { can } = useCan(); can("org.members.manage")
 */
export function useCan(): {
  can: (claim: string) => boolean;
  claims: string[];
  orgRole: string | null;
} {
  const { data } = useSession();
  const claims = data?.user.claims ?? [];
  return {
    can: (claim: string) => claims.includes(claim),
    claims,
    orgRole: data?.user.orgRole ?? null,
  };
}
