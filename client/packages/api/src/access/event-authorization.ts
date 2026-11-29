import type {
  DeliveryPackage,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  EventPermission,
  EventRole,
} from "@eventorch/api/contracts/orchestration";

export type PackageAuthorizationAction =
  | "MANAGE_PACKAGE_TEAM"
  | "MANAGE_ASSIGNED_PACKAGE"
  | "SUBMIT_PACKAGE_FOR_REVIEW"
  | "MANAGE_ASSIGNED_DELIVERY"
  | "ACCEPT_PACKAGE_OUTPUT"
  | "POST_TO_FEED";

/** Event-level actions shared with the backend policy vocabulary. */
export type EventAuthorizationAction =
  | "VIEW_EVENT"
  | "VIEW_CONTROL_CENTRE"
  | "MANAGE_PACKAGE_TEAM"
  | "MANAGE_ASSIGNED_PACKAGE"
  | "SUBMIT_PACKAGE_FOR_REVIEW"
  | "EDIT_CONCEPT"
  | "MANAGE_TEAM"
  | "GOVERN_COORDINATION"
  | "MANAGE_DEPENDENCIES"
  | "CONFIRM_PACKAGE_PLAN"
  | "MANAGE_ASSIGNED_DELIVERY"
  | "MANAGE_SERVICE_SOURCING"
  | "ACCEPT_PACKAGE_OUTPUT"
  | "MANAGE_COMMERCIALS"
  | "MANAGE_RISKS"
  | "MANAGE_LIFECYCLE"
  | "APPROVE_PLAN"
  | "COMMENT"
  | "POST_TO_FEED";

/** Describes the effective event policy needed by a feature view. */
export interface EventAuthorizationSnapshot {
  readonly role: EventRole | null;
  readonly permissions: readonly EventPermission[];
  readonly actions?: readonly string[];
  readonly packageActions?: Readonly<Record<string, readonly string[]>>;
  readonly serviceActions?: Readonly<Record<string, readonly string[]>>;
}

/** Returns whether the event-level policy grants one capability. */
export function canEvent(
  authorization: EventAuthorizationSnapshot | null | undefined,
  permission: EventPermission,
): boolean {
  return authorization?.permissions.includes(permission) ?? false;
}

/** Mirrors the canonical backend event-role matrix for display-only decisions. */
export function canEventAction(
  authorization: EventAuthorizationSnapshot | null | undefined,
  action: EventAuthorizationAction,
): boolean {
  if (!authorization) return false;
  if (authorization.actions) return authorization.actions.includes(action);
  if (authorization.role === null && canEvent(authorization, "EDIT_PLAN"))
    return true;
  if (action === "VIEW_EVENT") return canEvent(authorization, "READ");
  if (action === "COMMENT") return authorization.role !== "OBSERVER";
  if (authorization.role === "LEAD_PLANNER") return true;
  if (authorization.role !== "DELIVERY_LEAD") return false;
  return (
    action === "VIEW_CONTROL_CENTRE" ||
    action === "POST_TO_FEED" ||
    action === "MANAGE_ASSIGNED_DELIVERY" ||
    action === "MANAGE_DEPENDENCIES" ||
    action === "MANAGE_RISKS"
  );
}

/**
 * Applies the same package-scoped rule as the backend for the signed-in user.
 * This is a display decision only; every mutation is still checked server-side.
 */
export function canPackage(
  authorization: EventAuthorizationSnapshot | null | undefined,
  deliveryPackage: DeliveryPackage,
  currentTeamMemberId: string | null | undefined,
  action: PackageAuthorizationAction,
): boolean {
  if (!authorization) return false;
  if (
    action !== "SUBMIT_PACKAGE_FOR_REVIEW" &&
    canEventAction(authorization, action)
  )
    return true;
  if (authorization.packageActions?.[deliveryPackage.id]?.includes(action))
    return true;
  if (action === "SUBMIT_PACKAGE_FOR_REVIEW") {
    if (!currentTeamMemberId) return false;
    return deliveryPackage.packageTeam.some(
      (item) =>
        item.teamMemberId === currentTeamMemberId &&
        item.role === "ACCOUNTABLE",
    );
  }
  if (authorization.role === null && canEvent(authorization, "EDIT_PLAN")) {
    return true;
  }
  if (authorization.role === "LEAD_PLANNER") return true;
  if (authorization.role === "DELIVERY_LEAD" && action === "POST_TO_FEED")
    return true;
  if (
    authorization.role === "DELIVERY_LEAD" &&
    (action === "MANAGE_PACKAGE_TEAM" || action === "MANAGE_ASSIGNED_DELIVERY")
  )
    return true;
  if (!currentTeamMemberId) return false;
  const packageMember = deliveryPackage.packageTeam.find(
    (item) =>
      item.teamMemberId === currentTeamMemberId && item.role !== "OBSERVER",
  );
  if (!packageMember) return false;
  if (action === "POST_TO_FEED") return packageMember.role !== "OBSERVER";
  if (action === "ACCEPT_PACKAGE_OUTPUT" && packageMember.role === "REVIEWER") {
    return true;
  }
  if (
    packageMember.role === "ACCOUNTABLE" &&
    action === "MANAGE_PACKAGE_TEAM"
  ) {
    return true;
  }
  if (
    (packageMember.role === "ACCOUNTABLE" ||
      packageMember.role === "RESPONSIBLE") &&
    action === "MANAGE_ASSIGNED_PACKAGE"
  ) {
    return true;
  }
  if (
    (packageMember.role === "ACCOUNTABLE" ||
      packageMember.role === "RESPONSIBLE") &&
    action === "MANAGE_ASSIGNED_DELIVERY"
  ) {
    return true;
  }
  return false;
}

/** Limits provider sourcing to the service's assigned coordinator or Package Lead. */
export function canSourceService(
  authorization: EventAuthorizationSnapshot | null | undefined,
  deliveryPackage: DeliveryPackage,
  engagement: ServiceEngagement,
  currentTeamMemberId: string | null | undefined,
): boolean {
  if (!authorization) return false;
  if (authorization.role === null && canEvent(authorization, "EDIT_PLAN")) {
    return true;
  }
  if (authorization.role === "LEAD_PLANNER") return true;
  if (
    authorization.actions?.includes("MANAGE_SERVICE_SOURCING") ||
    authorization.packageActions?.[deliveryPackage.id]?.includes(
      "MANAGE_SERVICE_SOURCING",
    ) ||
    authorization.serviceActions?.[engagement.id]?.includes(
      "MANAGE_SERVICE_SOURCING",
    )
  )
    return true;
  if (!currentTeamMemberId) return false;
  const packageMember = deliveryPackage.packageTeam.find(
    (member) => member.teamMemberId === currentTeamMemberId,
  );
  if (!packageMember) return false;
  return (
    packageMember.role === "ACCOUNTABLE" ||
    engagement.coordinatorPackageMemberId === packageMember.id
  );
}
