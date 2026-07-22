# Multi-Tenant Event Access Control

## Business Problem

Eventorch is a multi-tenant SaaS product where multiple organizations share the same database, and within an organization, different people (lead planner, workstream lead, service owner, general collaborator) need different levels of access to the same event. Getting this wrong either locks out legitimate collaborators or leaks one client's event data to another.

## Technical Complexity: Senior-level

The system composes three independent authorization layers correctly and in the right order: tenancy isolation (`TenantFilter` populating a request-scoped `TenantContext` from JWT claims), an org-level claim override (`EVENTS_MANAGE_ALL`), and per-event RBAC sourced from an `EventTeamMember` row. A stale team-membership row must never outrank a revoked org membership, so tenancy is checked unconditionally first — a subtle ordering requirement that's easy to get backwards. See [`../architecture/backend-architecture.md`](../architecture/backend-architecture.md#authorization-two-layer-resolve-then-check) for the code-level walkthrough.

## Engineering Concepts Demonstrated

- Domain modeling
- RBAC
- JWT-based stateless authentication
- Method-level authorization (`@PreAuthorize` + a custom permission-evaluator bean)
- Tenant isolation without database-level row-level security
- Resolve-then-check patterns (`canByEventIdOrSlug`)
- Assignee-based access exceptions (`canUpdateWorkItem`)

## Portfolio Value

**High.** Strong technical-article and interview topic — "how do you design authorization for a B2B multi-tenant app without RLS." Worth a deep-dive article on its own, including the honest caveat that CORS is currently hardcoded and a handful of endpoints are still missing method-level `@PreAuthorize` (tracked in [`../recommendations.md`](../recommendations.md)).
