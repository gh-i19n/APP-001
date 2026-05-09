# Problem Statement

## The Core Problem

Organizations and professionals who plan complex real-world events suffer from fragmented tooling,
manual coordination overhead, lack of real-time operational visibility, and no systematic way to
handle dependency failures when things go wrong.

## How Events Are Planned Today

A typical corporate event planner's toolkit:

| Tool | Used For | Limitation |
|---|---|---|
| Google Sheets / Excel | Task tracking, vendor lists, budgets | No dependency resolution, no real-time state, manual updates |
| WhatsApp / Slack / Email | Vendor communication, team coordination | Unstructured, no event context, lost messages, no audit trail |
| Google Calendar / Calendly | Scheduling, timeline | Time-only coordination, no dependencies or resources |
| Eventbrite / Cvent | Registration, ticketing | Attendee-focused only, no internal orchestration |
| HoneyBook / Dubsado | Vendor contracts, invoicing | Single-vendor focus, no cross-vendor coordination |
| Paper checklists / printed run-of-show | Day-of execution | Static, can't adapt to changes, no team visibility |

## Quantified Impact

| Metric | Current State |
|---|---|
| Planning time lost to coordination | 30–40% of total planning hours spent on communication and manual dependency tracking |
| Events with execution failures | 15–25% of complex events experience at least one significant timeline failure due to uncaught dependency issues |
| Post-event analysis capability | Near-zero — no structured audit trail means lessons learned are anecdotal, not data-driven |
| Planner burnout | High — the cognitive load of holding the entire event graph in one person's head is unsustainable |

## Root Causes

1. **No single source of truth** — Event state is distributed across spreadsheets, chat threads,
   calendars, and the planner's memory. Inconsistency is inevitable.
2. **No dependency management** — When Vendor A delays, nobody systematically knows that Tasks B,
   C, and D are now at risk. The planner manually traces the dependency chain.
3. **No real-time visibility** — During event execution, stakeholders operate on stale information.
   The planner is a human broadcast system.
4. **No automation** — Repetitive coordination tasks (reminders, status checks, handoff
   notifications) are done manually every time.
5. **No institutional memory** — After the event, the knowledge of what worked and what failed
   leaves with the planner. There's no replayable execution log.

## Why This Hasn't Been Solved

- **Domain complexity**: Events involve temporal constraints, resource constraints, human
  availability, physical logistics, and emotional stakes — all simultaneously. Modeling this is hard.
- **Market fragmentation**: "Events" spans weddings, conferences, festivals, internal ops — each
  with different vocabulary and workflows. A generic solution has been elusive.
- **Technical requirements are high**: Real-time state sync, DAG traversal, dependency resolution,
  multi-user concurrency, offline support — this is distributed systems territory, not CRUD.
- **Vendor inertia**: Event software has focused on the "attendee experience" (registration,
  ticketing, engagement) because that's where the obvious B2C money is. The "planner experience"
  has been underserved.

## The Opportunity

A platform that models events as orchestration graphs — and provides a professional operational
control plane — creates a new software category. This is not incremental improvement over
spreadsheets. It's a paradigm shift in how events are planned, executed, and analyzed.
