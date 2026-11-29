# ADR-002: Registered supplier identity and request inbox

## Context

Eventorch previously stored providers inside each planner organization. A quote invitation belonged to one RFP candidate and one expiring token. A supplier receiving two invitations had two separate pages and no account-level view. External listings from Geoapify could also lack a contact route.

## Decision

- A registered supplier owns a supplier organization and one directory profile with a business name, service category, location, email, phone, website, and description. The profile is explicitly supplier-provided; registration does not imply business verification.
- Planner-owned `providers` remain local relationship records. Saving a registered supplier creates or reuses a local provider linked by `supplier_organization_id`. An RFP candidate retains its supplier organization link and invitation snapshot.
- The supplier inbox queries candidates by supplier organization across events. Each request remains scoped to its own RFP for quote and decline actions. Server access checks the current active organization membership and supplier organization type before returning inbox data.
- Existing emailed links remain scoped to one request. A signed-in supplier may attach an older link to its inbox when the recipient email matches its account email or published business email. After that token is validated, unclaimed invitations with the same recipient email and supplier name are attached together only when the registered business name also matches. This supports multiple local provider records for one supplier across events. A link already attached to another supplier cannot be reassigned through this flow.
- Planner sourcing starts with the Eventorch directory; a planner's saved providers and Geoapify search remain available. External listings do not become registered suppliers by name matching.

## Consequences

The new directory and inbox need a schema migration and authenticated supplier session. Existing tenant providers and invitation links keep their identifiers and behavior. Planner provider snapshots can become stale when a supplier edits its profile; selecting a registered supplier again refreshes the local copy. Contact details are visible to signed-in planner organizations, as explained during supplier registration.

The account is a durable organization identity. Future supplier team membership and verification can build on it without treating a public listing or company name as proof of ownership.
