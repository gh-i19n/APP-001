# ADR-008 — Separate organization onboarding from event assignment

Date: 2026-09-29  
Status: Implemented in the working tree; runtime verification pending.

## Context

The Collaborators page had no way to add or invite organization members even though an admin-only add-member API existed. The People page's event invitation flow implicitly created organization memberships, allowing an event team manager to perform a membership action that the organization API reserved for admins. Its copy and acceptance screen described event access without disclosing the organization membership side effect.

## Decision

1. Organization administrators own organization membership. From Collaborators, an admin can add an existing Eventorch account or invite a new account to the organization, choose the organization role, and manage pending invitations.
2. New organization invitations have their own token, expiry, delivery state, acceptance flow, and membership result. Accepting the invitation creates or links an account and activates organization membership; it does not assign the person to any event.
3. Event team managers can assign only active members of the event's organization. Event role selection remains on the event People page.
4. The legacy event invitation acceptance path no longer creates identities or organization memberships. Existing invitations can be accepted only by an account that already has an active membership in the event's organization.
5. People and event overview onboarding links lead to Collaborators and preserve a return path to the event People page. The People page layout remains unchanged; membership setup and event assignment are separate steps.
6. Invitation email delivery status is persisted. When delivery is unavailable or fails, an organization admin can copy the invitation URL, resend, or revoke the invitation.

## Consequences

- Organization administrators gain an in-app onboarding and pending-invitation workflow.
- A newly invited person must accept the organization invitation before a planner can assign them to an event.
- Event team managers without organization-admin access must ask an admin to onboard new people; they can still assign any active organization member.
- Legacy event invitations that target nonmembers no longer grant access. Those people must join the organization through an organization invitation first.
- The schema adds `organization_invitations` in Flyway V163. Invitation URLs remain bearer credentials and are returned only to organization admins for delivery recovery.
- Backend compilation passed. Frontend typecheck is currently blocked by pre-existing errors in unrelated collaboration, control, coordination, and lifecycle files. Runtime verification remains pending.
