# Current Feature Context

**Feature Name**: Provider Invitation — Backend Slice 1
**Status**: Building (Backend Implementer)
**Started**: 2026-05-16T00:00:00+01:00

## Goal

Attaching a provider to a Service triggers a (simulated) invitation; provider accept/decline
flips the Service status via the existing state machine. Swappable `MessagingGateway` so the
WhatsApp adapter can be plugged in later without touching the workflow.

## Scope

- New module `modules/invitation/` (domain, application, infrastructure, interfaces).
- Hooks: `ServiceService.createService` / `updateService` send invites.
- Public token-based endpoint: `POST /api/v1/invitations/{token}/respond`.
- New aggregate `ProviderInvitation` with its own state machine.
- New Flyway migration `V7__provider_invitations.sql`.
- `LoggingMessagingGateway` is the default dev adapter (file + curl logs).
- `Service.acceptProvider(...)` and `Service.declineProvider()` domain methods.
- `ProviderAcceptedEvent` / `ProviderDeclinedEvent` published; listener applies to Service.

## Acceptance Criteria

- [ ] Creating a service with provider attached creates a PENDING `ProviderInvitation` row.
- [ ] LoggingMessagingGateway writes structured INFO log + JSONL line + ready curl.
- [ ] `POST /api/v1/invitations/{token}/respond` accepts {decision: ACCEPTED|DECLINED}.
- [ ] On ACCEPTED, Service transitions NOT_ASSIGNED → ASSIGNED via the existing state machine.
- [ ] On DECLINED, Service clears providerId/providerName, stays NOT_ASSIGNED.
- [ ] Concurrent responses are protected by `@Version` on the invitation aggregate.
- [ ] `./gradlew compileJava` passes with no new warnings.
- [ ] `./gradlew test` passes.

## Held over (intentional)

- Expiry sweep job — repo method shape is added (`findByExpiresAtBeforeAndStatus`)
  but no scheduled component yet (out of slice 1 scope).
- WhatsApp adapter — interface in place, only the LOGGING adapter is implemented.
- Audit log of invitation events beyond domain events — out of slice 1.
