import type { EventAuthorizationAction } from "../access/event-authorization";

export type EventRoleScope = "EVENT" | "PACKAGE" | "SERVICE";

export interface EventCustomRole {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly scope: EventRoleScope;
  readonly permissions: readonly EventAuthorizationAction[];
  readonly version: number;
}

export interface EventRoleAssignment {
  readonly id: string;
  readonly roleId: string;
  readonly teamMemberId: string;
  readonly resourceId: string | null;
}

export interface EventRoleCatalogue {
  readonly customRoles: readonly EventCustomRole[];
  readonly assignments: readonly EventRoleAssignment[];
  readonly eventPermissions: readonly EventAuthorizationAction[];
  readonly packagePermissions: readonly EventAuthorizationAction[];
  readonly servicePermissions: readonly EventAuthorizationAction[];
}

export interface EventRoleDraft {
  readonly name: string;
  readonly description: string;
  readonly scope: EventRoleScope;
  readonly permissions: readonly EventAuthorizationAction[];
}
