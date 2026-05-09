# Competitive Landscape

## The Gap

No existing product models real-world events as orchestration problems with DAG-based dependency
graphs, human-in-the-loop workflows, and real-time operational state management. Each category of
existing tools solves a narrow slice of the problem.

## Competitive Analysis

### Category 1 — Project Management Tools

| Tool | Strengths | Why Insufficient for Event Orchestration |
|---|---|---|
| **Asana** | Task management, timelines, dependencies | Task-centric, not event-centric. No real-time ops dashboard. No resource scheduling with hard constraints. Dependencies are simple (blocked-by), not a true DAG. |
| **Monday.com** | Visual boards, automations | Same as Asana. Visual is not the same as operational. No event lifecycle, no day-of execution mode. |
| **Jira** | Workflow states, automation | Developer-focused. Clunky for non-technical event planners. No real-time dashboard. |
| **ClickUp** | All-in-one, Gantt charts | Feature-bloated. Everything is a task. No event domain model. No resource scheduling engine. |
| **Notion** | Flexible databases, documents | Not a workflow tool. Manual state management. No automation. No real-time. |

**Verdict**: PM tools treat events as projects — a collection of tasks. They don't model the event
as a living orchestration graph with temporal constraints, resource allocation, and real-time
operational state.

### Category 2 — Calendar & Scheduling Tools

| Tool | Strengths | Why Insufficient |
|---|---|---|
| **Google Calendar** | Ubiquitous, simple | Time-only. No dependencies, no resources, no workflows. One-dimensional (time). |
| **Calendly** | Meeting scheduling | Single-use-case scheduling. Not event orchestration. |
| **Doodle** | Group availability polling | Simple polling, not complex event timeline construction. |

**Verdict**: Calendar tools handle one dimension (time) of a multi-dimensional problem.

### Category 3 — Event Management Platforms

| Tool | Strengths | Why Insufficient |
|---|---|---|
| **Eventbrite** | Registration, ticketing, attendee management | Attendee-facing only. No internal orchestration, no vendor coordination, no resource management. |
| **Cvent** | Enterprise event management, venue sourcing | Attendee/registration-focused. Complex, expensive. Orchestration features are bolt-ons, not core. |
| **Bizzabo** | Event marketing, engagement | Marketing-focused. Not an orchestration platform. |
| **Hopin / RingCentral** | Virtual/hybrid event platform | Virtual event delivery, not planning/orchestration. |

**Verdict**: Event management tools face the attendee. The Event Orchestrator faces the planner
and the operational team. Different side of the same event.

### Category 4 — Workflow Automation

| Tool | Strengths | Why Insufficient |
|---|---|---|
| **Zapier** | Integration glue, triggers/actions | Linear trigger-action pipelines. No long-running human workflows. No operational state. No event model. |
| **Make (Integromat)** | Visual workflow builder | Same as Zapier. Visual workflow != event orchestration. No human-in-the-loop. |
| **n8n** | Open-source workflow automation | Gets closest — visual DAG-like workflows. But designed for API/data pipelines, not real-world event execution. No human task management, no resource scheduling, no real-time ops dashboard. |

**Verdict**: Workflow tools automate digital processes. Events involve physical resources, human
judgment, and unpredictable real-world conditions. Different domain.

### Category 5 — Workflow Engines (Infrastructure)

| Tool | Strengths | Why Insufficient |
|---|---|---|
| **Temporal** | Durable execution, retries, sagas | Infrastructure-level. Developer-facing SDK. No event-domain modeling. No end-user UI for event planners. Powerful but raw. |
| **Cadence** | Uber's workflow engine (predecessor to Temporal) | Same as Temporal. Infrastructure, not product. |
| **Camunda** | BPMN workflow engine | Process automation for enterprises. Heavy, Java-centric, designed for business processes not physical events. |
| **AWS Step Functions** | Serverless workflow orchestration | Cloud-infrastructure focused. Not user-facing. No event domain. |

**Verdict**: Workflow engines are the right architectural foundation but the wrong product surface.
We can use Temporal/Camunda under the hood while providing an event-domain UX layer on top.

### Category 6 — Niche Event Tools

| Tool | Strengths | Why Insufficient |
|---|---|---|
| **HoneyBook** | Independent business management (contracts, invoices) | Solo-planner focused. Not orchestration. |
| **Aisle Planner** | Wedding planning (checklists, design) | Wedding-specific. Simple checklists, not DAG-based orchestration. |
| **Social Tables** | Event diagramming, seating | Floor plans and seating. Not orchestration. |
| **Tripleseat** | Venue/restaurant event sales | Venue sales CRM, not event orchestration. |

**Verdict**: Niche tools solve specific event sub-problems. None attempts the orchestration layer
that connects them all.

## Competitive Moat

Our defensibility comes from:

1. **Domain model depth** — Modeling events as orchestration graphs with temporal, resource,
   and dependency semantics is hard to replicate quickly.
2. **Real-time operational state** — Distributed systems expertise is a barrier to entry for
   PM-tool companies.
3. **Data network effects** — Event templates and blueprints improve with usage. Vendor
   performance data accumulates.
4. **Integration breadth** — Plugin architecture creates switching costs as users connect their
   tool ecosystem.
5. **AI training data** — The event execution log is proprietary data for training
   orchestration AI (Phase 3).

## Market Positioning

```
                        High Complexity / Power
                              │
                    Temporal ─┤
                    Camunda    │     ★ Event Orchestrator Platform
                    n8n        │       (our space)
                               │
              ─────────────────┼──────────────────
                               │
                    Asana      │     Eventbrite
                    Monday     │     Cvent
                    Jira       │     Bizzabo
                               │
                        Low ───┴─── High
                         Event-Domain Specificity
```

We sit in the upper-right quadrant: high technical power (orchestration engine) combined with
deep event-domain specificity. No competitor occupies this space today.
