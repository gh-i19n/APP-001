# Subsystem Review: Event roles and scoped access

## 1. Executive Summary

Event roles decide who can govern an event and who can act on named delivery records. Before this correction, one broad role field and a separate package assignment model made Delivery Lead unclear, while Settings showed an incomplete permission matrix. The implementation now adds event-owned custom roles with event, package, or service scope, preserves the existing package and service assignments, and reserves approval and role administration from custom grants. Database migration and runtime behavior have not been exercised.

## 2. Scope

Included: event team roles, package and service lead assignments, custom role definitions, grants, assignments, event authorization checks, invitation migration, and role management UI. Excluded: organization role administration, client contact access, and production deployment. Related subsystems: package delivery, provider sourcing, Control Centre, invitations, and organization membership.

## 3. Current Behavioral Model

### Purpose

The previous model gave every event team member one event role and used separate assignments for specific work.

### Actors

A Lead Planner governed the event. A Delivery Lead had broad operational access. Collaborators, reviewers, and observers had limited event access. Package team members and service coordinators gained record-specific actions. Organization Admins had an independent `events.manage_all` claim.

### Entry

People, Settings > Roles, package workspaces, service workspaces, Control Centre, and related APIs each exposed some part of the model. Event membership and active organization membership were prerequisites.

### Journey

Add a team member → choose one event role → optionally assign a package or service → act on the record. Settings showed a fixed matrix rather than the member's full effective permissions.

### Actions

Lead Planner could administer the team and approve plans. Package accountables could manage their package. Service coordinators could source their assigned service. Delivery Lead could act across delivery work without a named assignment.

### States

The event role was one enum value. Package and service assignments were separate. An unassigned collaborator could view and comment but could not manage delivery records. Removed organization membership should deny access.

### Transitions

Team role changes replaced the event-wide value. Package and service changes altered record-specific authority. There was no event-owned custom role creation or assignment transition.

### Feedback

The Settings matrix named Delivery Lead and showed only a subset of enforced actions. It did not explain the difference between event participation and named delivery responsibility.

### Rules

Server checks were split between `EventPermissions`, package team records, and service coordinator records. The former Delivery Lead tier was a broad exception to assignment scope.

### Permissions

`EventPermissions` held the central action matrix. Team membership and organization membership were separate requirements. Some direct UUID and resource paths needed stronger tenant and resource binding checks.

### Failure Paths

Unknown actions, stale membership, cross-event resources, and competing Lead Planner removals could produce inconsistent decisions or confusing errors.

### Exit

A member could be removed or have their role changed. Package and service assignments remained separate from the event role.

## 4. State Transition Map

`No event membership → team invitation/add → basic event access`; `basic access → package assignment → package actions`; `basic access → service coordinator assignment → service sourcing`; `active membership → organization removal → access denied`. The corrected model adds `custom role draft → saved role → scoped assignment → effective grants → assignment removal/archive`.

## 5. Workflow Map

Lead Planner or authorized Organization Admin opens Event > People > Roles & access → reviews standard roles and current leads → creates a custom role with one scope and selected permissions → assigns an active team member and, for scoped roles, a named record → member sees permitted actions. Changing permissions updates all assignments of that role. Removing an assignment revokes its grants. Archiving requires removing assignments first.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
|---|---|---|---|---|
| G1 | Ambiguous | Delivery Lead had event-wide delivery authority without a clear job or named scope. | `EventRole`, `EventPermissions` | Hard to explain and govern. |
| G2 | Missing | No saved event-owned role definitions or scoped grant assignments. | Previous team model; V170 adds the missing tables. | Teams could not tailor access. |
| G3 | Inconsistent | Settings showed a partial static matrix while API checked more actions. | Former `roles-permissions-view.tsx`; `EventAuthorizationAction` | Misleading access expectations. |
| G4 | Unsafe | Some permission checks did not bind IDs to the current tenant/event before broad authorization. | Earlier `EventPermissions` paths | Cross-record decisions could be wrong. |
| G5 | Fragile | Concurrent team edits could remove the last active Lead Planner. | `EventTeamMemberService` | Event governance could lose its owner. |

## 7. Corrected Behavioral Model

### Purpose

Give each event understandable roles and enforce only the powers granted at the right event or record scope.

### Actors

Lead Planner owns event decisions. Package Lead owns a named package. Service Lead coordinates a named provider service. Collaborator contributes to assigned work. Reviewer decides assigned reviews. Observer views. An authorized Organization Admin may administer across events under a separate organization claim.

### Entry

The Event People page shows the live role catalogue and editor. Package and service workspaces remain the place to assign their standard leads. APIs enforce the same permissions independently of UI visibility.

### Journey

Add an active organization member to the event → assign standard record responsibility or create a custom role → choose event, package, or service scope → choose allowed grants → assign the member and record → act only within that scope. Remove assignments before archiving a role.

### Actions

Create, update, archive, assign, and unassign custom roles; change the basic event role; assign package and service leads in their workspaces; use granted actions. Custom roles cannot grant plan approval, supplier award approval, commercial commitments, or role administration.

### States

Custom roles are active or archived. Assignments are present or absent. Grants are effective only while role, event team membership, and organization membership are active and the target record belongs to the event.

### Transitions

`Created → assign → active authority`; `role edit → changed authority`; `unassign → revoked authority`; `all assignments removed → archive → unavailable for new assignments`. Last Lead Planner removal is rejected.

### Feedback

The editor names scope and permissions in plain language, disables invalid saves, shows load/empty/error states, and reports mutation success/failure. Standard leads and unassigned records are visible on the Roles & access tab.

### Rules

A custom role has exactly one scope and at least one permitted grant. Event grants apply across the event; package and service grants require the exact resource ID. Role names are unique within active roles for an event. Server authorization is authoritative.

### Permissions

`MANAGE_TEAM` controls role mutations. `VIEW_EVENT` permits reading the catalogue. Custom roles cannot grant `MANAGE_TEAM`, `APPROVE_PLAN`, `MANAGE_COMMERCIALS`, or other excluded high-impact actions. Organization claims remain separate.

### Failure Paths

Invalid scope, missing resource, inactive member, duplicate name, stale version, and role archive while assigned are rejected without partial state. UI shows the error and retains the user's draft. Server rechecks tenant and record ownership.

### Exit

A saved role remains available for assignment. A removed assignment stops granting access. An archived role remains in audit history but no longer grants access. Navigation away preserves server-saved work only.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
|---|---|---|---|
| Plan and supplier award approval | Lead Planner | Yes | Active event and organization membership; separate organization policy may apply to plan governance. |
| Manage event roles | Lead Planner; Organization Admin with full-event claim | Yes | Same organization and event. |
| Manage a package | Package Lead; scoped custom role | Yes | Named package only. |
| Source a service | Service Lead; Package Lead; scoped custom role | Yes | Named service or its package. |
| View Control Centre | Lead Planner; event-wide custom grant | Yes | Event-wide grant and active membership. |
| Comment | Lead Planner, Collaborator, Reviewer, permitted custom role | Yes | Event membership. |
| View | Active event member | Yes | Active organization membership. |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
|---|---|---|---|
| Duplicate name or forbidden grant | No role saved | Validation error | Change name or grant. |
| Missing/foreign record | No assignment saved | Assignment error | Choose a record in this event. |
| Inactive organization member | No assignment saved; access denied | Membership error | Restore membership through organization administration. |
| Stale role version | Existing role unchanged | Reload message | Refresh and reapply changes. |
| Archive role in use | Role stays active | Remove assignments message | Reassign/remove members first. |
| Network/server failure | Existing state retained | Error message | Retry after checking state. |

## 10. Implementation Plan

1. **Behavioral correctness:** Retire Delivery Lead from new choices and preserve existing users through a migrated custom role. Implemented in migration and invitation/team guards. Risk: migration has not run against a live database.
2. **State model:** Store event-owned role definitions and scoped assignments with active/archive state and optimistic version. Implemented in V170 and JPA models. Dependency: database migration.
3. **Business rules:** Keep Lead Planner for high-impact event decisions; retain package and service responsibility on named records. Implemented in grant allowlists and existing record assignments. Risk: organization-wide administrative policy remains separate.
4. **Permissions:** Enforce event, organization, member, and resource binding on the server; union valid custom grants with standard roles. Implemented in `EventPermissions` and `EventCustomRoleService`.
5. **API/backend:** Expose role catalogue and mutation endpoints, audit changes, and include effective event and scoped actions in event detail. Implemented in controllers and services. Dependency: V170.
6. **UI:** Put role management in Event People, show current standard leads, and remove the misleading event matrix from Organization Settings. Implemented in `event-roles-tab.tsx` and `roles-permissions-view.tsx`.
7. **Feedback/errors:** Show loading, empty, failure, disabled, and success states; retain drafts after failed saves. Implemented in the role editor. Runtime behavior remains to be verified.
8. **Cleanup/refactoring:** Keep legacy enum values only for historical compatibility and remove their new-assignment paths. Implemented for invitation/team entry; old dead tool-catalog references remain internal and should be removed when that catalogue is consolidated.

## 11. Verification Boundary

Static checks: backend `compileJava` and focused frontend ESLint passed. Frontend typecheck is blocked by pre-existing errors in `messages-model.test.ts` and `package-planning-model.test.ts`; it showed no new role-file errors. No automated tests, manual tests, browser validation, database migration run, or production deployment were performed. The developer will test runtime behavior manually under the subsystem-review skill's verification policy.

## 12. Open Questions

Should Organization Admin's existing full-event claim retain plan approval and package editing after a later organization-policy review? This implementation leaves that separate policy intact. The user has already decided that custom event roles cannot grant high-impact powers.
