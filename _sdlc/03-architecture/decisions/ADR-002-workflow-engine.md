# ADR-002 — Workflow Execution Strategy

**Status**: Accepted
**Date**: 2026-05-08

## Context

The Event Orchestrator Platform needs a workflow execution engine capable of:
- DAG-based dependency resolution across tasks, resources, and actors
- Propagating state changes (task completion → dependent tasks become ready)
- Critical path analysis and re-calculation on change
- Handling graphs up to 500 nodes (MVP) and 10,000+ nodes (Scale)
- Supporting long-running workflows (weeks/months for event planning)
- Being built and maintained by a 2-person team within 6 months

Two approaches were evaluated: **adopt Temporal** (durable execution engine) vs **build a custom
DAG executor** with PostgreSQL-backed persistence.

## Options Considered

### Option A — Temporal (Durable Execution Engine)

- Workflows survive infrastructure failures — state is replayed from event history
- Built-in retry policies, timeouts, sagas, and compensation logic
- SDK support for Java (native), mature and proven at Uber, Netflix, Stripe
- Requires running Temporal Server (database + worker + UI — operational burden)
- Steep learning curve — workflows-as-code paradigm requires mental model shift
- Overkill for MVP: most workflows are human-paced (hours/days), not millisecond-sensitive
- Adds operational complexity: managing Temporal Server, debugging replay issues

### Option B — Custom DAG Executor + PostgreSQL

- Lightweight Spring Boot service with DAG resolution logic
- Tasks and dependencies stored in PostgreSQL (adjacency list model)
- State transitions triggered via API calls (synchronous for simple, async via queue for complex)
- Critical path calculated using topological sort + longest-path algorithm
- Long-running workflows polled by Quartz scheduler, not continuously executing
- 2 people can build and fully understand it in weeks, not months

## Decision

**Option B — Custom DAG Executor for MVP. Evaluate Temporal at Growth phase.**

## Rationale

1. **Team capacity** — 2 people, 6 months, one codebase to own. Learning Temporal's mental model,
   SDK, and operational requirements would consume 2–4 weeks of productive time with no
   user-facing value delivered.

2. **MVP workflow characteristics** — MVP workflows are human-paced. A task transitions from
   `PENDING` to `READY` when a dependency completes — this doesn't require millisecond-precision
   durable execution. PostgreSQL with optimistic locking handles this reliably.

3. **Graph size** — MVP supports up to 500 nodes per event. Topological sort + critical path on a
   500-node DAG is O(V+E) — trivial for PostgreSQL recursive CTEs or in-memory computation.
   Temporal's value becomes clearer at 10,000+ nodes with complex retry logic.

4. **Simplicity** — The custom executor is a plain Spring service. We can reason about it
   completely. Debugging is straightforward (SQL queries, logs, breakpoints). Temporal debugging
   requires understanding replay semantics.

5. **Migration path** — We design the DAG executor behind a clean interface (`WorkflowEngine`).
   If we later adopt Temporal, we swap the implementation without changing domain logic.

## Implementation Plan

### DAG Executor Design

```java
public interface WorkflowEngine {
    void onTaskCompleted(TaskId taskId);
    void onTaskBlocked(TaskId taskId, BlockReason reason);
    List<TaskId> getReadyTasks(EventId eventId);
    List<TaskId> getImpactedTasks(TaskId failedTaskId);
    CriticalPath calculateCriticalPath(EventId eventId);
}
```

### Key Components

1. **Adjacency List Store** — PostgreSQL tables: `task_dependencies(task_id, depends_on_task_id)`
   with recursive CTE queries for upstream/downstream traversal
2. **State Transition Service** — Validates and applies task state changes; triggers
   `WorkflowEngine` for dependency propagation
3. **Critical Path Calculator** — Topological sort with longest-path dynamic programming;
   cached per event, invalidated on graph mutation
4. **Async Worker** — RabbitMQ consumer for non-blocking dependency resolution on large graphs
   (post-MVP optimization)

### Invariants

- No circular dependencies (validated at edge creation)
- All predecessors must be `COMPLETED` before a task transitions to `READY`
- A `BLOCKED` task blocks all downstream tasks (cascading `AT_RISK` status)
- Critical path is recalculated lazily (on demand or on significant graph change)

## Consequences

### Positive
- 2 people can build, test, and own the entire execution engine
- No external infrastructure dependency (no Temporal Server to manage)
- Full visibility into execution behavior (no replay debugging)
- Clean abstraction enables future Temporal adoption

### Negative
- No durable execution out of the box — infrastructure failure during a state transition
  requires recovery logic (design state transitions to be idempotent)
- Manual retry/compensation logic (Temporal provides this declaratively)
- At 10,000+ nodes, the custom executor may need performance optimization that Temporal
  handles internally

### Mitigations
- All state transitions are idempotent (UPSERT semantics)
- State changes are atomic within a database transaction
- Audit log records every transition for manual recovery if needed
- Performance benchmarking at 500, 1,000, 5,000, and 10,000 nodes to identify breaking points

## Related Decisions

- ADR-001 — Backend Framework Selection
- ADR-003 — Database Selection (upcoming)
- ADR-004 — Multi-Tenancy Strategy (upcoming)
