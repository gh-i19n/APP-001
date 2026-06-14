# Cvent ↔ Eventorch Implementation Alignment

> Reference document for scoping decisions. When a new feature is proposed, check it
> against this guide first. If it falls outside the defined boundaries, it requires an
> explicit ADR before implementation begins.

---

## Core Architectural Difference

Cvent owns the **execution layer** — their software *is* the registration, *is* the check-in,
*is* the streaming platform. Planners stay because switching means losing tooling, not just data.

Eventorch owns the **coordination layer** — the platform ensures the right person is assigned,
briefed, tracked, and accountable for each service. Execution is facilitated through the platform,
not replaced by it.

---

## Phase Alignment

| Cvent | Eventorch | What happens |
|---|---|---|
| Before | Planning | Brief, workstreams, services, dependency graph, budget |
| Before / During | Coordination | Provider assignment, requirements, contracts, confirmations, blockers |
| During | Execution | Live event — run of show, real-time timeline, on-site ops, incidents |
| After | Post-event | Budget reconciliation, feedback, reporting *(current gap)* |

**Key distinction:** Eventorch's execution phase is the **live event itself** (run of show),
not service delivery. Service delivery happens in coordination.

---

## Persona Alignment

| Cvent entry point | Eventorch app | Scope |
|---|---|---|
| Planner portal | `eventorch-app` | Plan design, coordination management, run of show |
| Supplier / vendor portal | `vendor` app | Service assignments, delivery workspace, provider dashboard |
| Attendee / client view | `portal` app | Event visibility, approval gates, budget dashboard, post-event report |

All three are separate Next.js apps sharing `@eventorch/ui`.

---

## Service Type Model

### Virtual / Digital services
Tool integrations embedded directly in the provider workspace.

| Service | Integration approach |
|---|---|
| Event Technology | Zoom, Teams, StreamYard (streaming); Slido (polling) |
| Communications | Email campaign tools (Mailchimp / SendGrid) |
| Registration | Embedded form builder or third-party integration |
| Programme & Content | Collaborative document editor (Google Docs / Notion) |
| Recording Distribution | Video hosting embed + distribution list |

### Physical / External services
Cvent's approach: marketplace for discovery + structured workflow for procurement + hardware
at physical touchpoints (OnArrival kiosks, lead scanners).

Eventorch's approach: **no dedicated marketplace**. Every registered external provider is
automatically a discoverable vendor. The provider workspace replaces the marketplace with a
structured brief → proposal → confirmation → delivery → invoice flow.

| Physical service need | Cvent | Eventorch |
|---|---|---|
| Provider discovery | Supplier Network (340K venues) | Auto-listed registered vendors by service category |
| Scoping | RFP sent from platform | Structured service brief generated from plan |
| Procurement | Proposal comparison, negotiation | Proposal submission, PO + contract milestone |
| Compliance | Document uploads (offline) | Document vault in provider workspace |
| Physical touchpoint | Hardware (kiosks, scanners) | Out of scope — see boundaries below |
| Payment | Offline | Invoice submission → planner payment management service |

---

## Module-to-Workstream Mapping

Cvent builds a dedicated software module for each operational domain. Eventorch models the
same domains as coordinated work items in the service catalog.

| Cvent module | Eventorch workstream | Eventorch service(s) |
|---|---|---|
| Registration | `registration-and-delegates` | Registration |
| Venue Sourcing | `venue-and-space` | Venue |
| Room Block (Passkey) | `travel-accommodation-transport` | Accommodation |
| AV / Production | `av-production-and-tech` | AV Production |
| Mobile Event Apps | `av-production-and-tech` | Event Technology |
| Speaker Management | `programme-and-content` | Speaker Management *(conditional)* |
| Diagramming | `venue-and-space` | *(no direct equivalent yet)* |
| Check-in / Badging (OnArrival) | `registration-and-delegates` | *(no direct equivalent yet)* |
| Lead Capture (iCapture) | `product-demo-messaging` | Lead Capture Pipeline *(PRODUCT_LAUNCH only)* |
| Budget / Finance | `budget-financial-control` | Budget Tracking, Procurement, Invoice Management |
| Sustainability | `risk-compliance-sustainability` | Sustainability Reporting *(conditional)* |
| Post-event Analytics | *(no module yet)* | *(current gap)* |

---

## Provider Workspace Model

When a team member or external provider is assigned to a service, they receive a
**scoped workspace** for that service. The workspace surface is determined by:

1. **Service type** (virtual → tool integrations; physical → structured delivery flow)
2. **Provider type** (internal team member vs. registered external vendor)
3. **Current phase** (coordination → scoping/requirements; execution → delivery status)

External providers also have a **persistent provider dashboard** across all their active
engagements — separate from any single service workspace.

```
Provider app routing
├── /(vendor)/                        → cross-event dashboard (all assignments)
└── /(vendor)/assignments/[serviceId] → scoped service workspace
```

---

## Scope Boundaries

### In scope
- Three-app architecture: planner, vendor, client portal
- Service workspace per assignment (virtual tool integrations + physical delivery flow)
- Auto-listed vendor discovery (no dedicated marketplace)
- Brief → proposal → confirmation → invoice flow for physical services
- Run-of-show execution surface for live event management
- Client portal: approvals, budget visibility, event tracking, post-event report

### Deliberately different from Cvent
- No owned execution software per module — provider workspace facilitates, not replaces
- No dedicated supplier marketplace — registration = auto-listing
- Coordination layer owns the vendor relationship, not a separate CRM product

### Out of scope (hardware / infrastructure)
- Check-in kiosks and badge printing hardware (Cvent's OnArrival)
- Physical lead scanner hardware (Cvent's iCapture)
- Any hardware-dependent execution feature

### Deferred (requires explicit ADR to unlock)
- Post-event analytics and ROI reporting module
- Tenant-configurable service catalog (custom workstreams/services per org)
- AI plan synthesis (`PlanProposalService` — ADR-007 Slice 5)
- Execution phase (run of show) — blocked on coordination phase completion
