# Workflow Graph Definitions

_DAG structure, dependency types, state propagation, critical path algorithm, and graph mutation rules._

---

## 1. Graph Structure

### Definition

An Event's orchestration graph is a **Directed Acyclic Graph (DAG)** where:

- **Nodes** = Tasks (the `tasks` table)
- **Edges** = Dependencies (the `dependencies` table, linking predecessor → successor)
- **Root nodes** = Tasks with no incoming edges (no predecessors — can start immediately)
- **Leaf nodes** = Tasks with no outgoing edges (no successors — nothing depends on them)

```
    ┌───┐     ┌───┐     ┌───┐
    │ A │────▶│ B │────▶│ D │
    └───┘     └───┘     └───┘
      │         │
      │         ▼
      │       ┌───┐     ┌───┐
      └──────▶│ C │────▶│ E │
              └───┘     └───┘

    Root: A (no incoming)
    Leaf: D, E (no outgoing)
    Critical path: A → B → C → E (or A → B → D, whichever is longest)
```

### Adjacency List Storage

All edges stored in a single table:

```sql
CREATE TABLE dependencies (
    id              UUID PRIMARY KEY,
    event_id        UUID NOT NULL REFERENCES events(id),
    predecessor_id  UUID NOT NULL REFERENCES tasks(id),
    successor_id    UUID NOT NULL REFERENCES tasks(id),
    dependency_type VARCHAR(20) NOT NULL DEFAULT 'FINISH_TO_START',
    lag_duration    BIGINT,  -- microseconds
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by      UUID NOT NULL REFERENCES users(id),

    UNIQUE(predecessor_id, successor_id)  -- No duplicate edges
);

CREATE INDEX idx_dependencies_predecessor ON dependencies(predecessor_id);
CREATE INDEX idx_dependencies_successor ON dependencies(successor_id);
CREATE INDEX idx_dependencies_event ON dependencies(event_id);
```

---

## 2. Dependency Types

### MVP: FINISH_TO_START + START_TO_START

| Type | Symbol | Semantics | MVP Support |
|---|---|---|---|
| **FINISH_TO_START** (FS) | A → B | B can only start AFTER A finishes | Yes |
| **START_TO_START** (SS) | A ⇉ B | B can only start AFTER A starts | Yes |
| FINISH_TO_FINISH (FF) | A ⇢ B | B can only finish AFTER A finishes | Post-MVP |
| START_TO_FINISH (SF) | A ⇝ B | B can only finish AFTER A starts | Post-MVP (rare) |

**Example SS use case**: "Once the AV team starts setting up the main stage (Task A), the
lighting team can start rigging (Task B)." B doesn't need A to finish — just to start.

For MVP, these two types cover the majority of real-world event coordination scenarios.

### Lag Duration

Each dependency can have an optional `lag_duration` — a delay between the predecessor completing
and the successor becoming ready.

Example: "After the venue is booked (Task A), wait 48 hours before sending invitations (Task B)."

This is stored as microseconds in the `lag_duration` field. When Task A completes:
- The system calculates `ready_at = A.actual_end + lag_duration`
- If `ready_at > now()`, Task B stays in PENDING with a `ready_at` timestamp
- A scheduled job (Quartz) checks for tasks whose `ready_at` has passed and transitions them

---

## 3. State Propagation Rules

### Task Completion → Successor Activation

When Task T transitions to COMPLETED or IN_PROGRESS:

```
1. Find all outgoing edges: SELECT successor_id, dependency_type FROM dependencies
   WHERE predecessor_id = :taskId

2. For each successor S:
   a. Find ALL predecessors of S:
      SELECT predecessor_id, dependency_type FROM dependencies WHERE successor_id = :S.id

   b. Evaluate based on dependency type:
      FS predecessors: ALL must be COMPLETED
      SS predecessors: ALL must be IN_PROGRESS or COMPLETED

   c. If ALL conditions are met for ALL predecessors:
      If S has lag_duration:
         Set S.ready_at = now() + lag_duration
      Else:
         Transition S: PENDING → READY
```

### Task Blocking → Downstream Impact

When Task T transitions to BLOCKED, propagation behavior depends on the Event's
`blockPropagation` setting:

**SOFT mode** (default):
```
1. Find all downstream tasks (transitive closure via recursive CTE)
2. Flag each downstream task as AT_RISK (soft status overlay — informational only)
3. Notify affected assignees that their tasks are at risk
4. Tasks remain in their current state — no automatic blocking
```

**HARD mode** (configurable per event):
```
1. Find all downstream tasks (transitive closure via recursive CTE)
2. Transition each downstream task to BLOCKED with reason: "Upstream task '{taskName}' blocked"
3. If a downstream task was already IN_PROGRESS, keep it IN_PROGRESS but flag AT_RISK
   (don't interrupt work already started)
4. Notify ALL affected assignees
```

The event owner can toggle between SOFT and HARD at any time. The default is SOFT to
prevent one person's delay from freezing the entire event.

### Cycle Prevention

When a new edge (A → B) is proposed, the system MUST verify no cycle is created:

```
WITH RECURSIVE reachable AS (
    -- Start from B, traverse all outgoing edges
    SELECT successor_id AS task_id FROM dependencies WHERE predecessor_id = :B.id
    UNION
    SELECT d.successor_id FROM dependencies d
    JOIN reachable r ON d.predecessor_id = r.task_id
)
SELECT EXISTS(
    SELECT 1 FROM reachable WHERE task_id = :A.id
) AS would_create_cycle;
```

If `would_create_cycle` is TRUE, the edge is REJECTED.

**Performance**: For a 500-node graph, this query accesses at most 500 rows in a recursive CTE —
well within acceptable latency (< 10ms on PostgreSQL).

---

## 4. Critical Path Algorithm

### Definition

The critical path is the **longest path from any root node to any leaf node** in the DAG.
It determines the minimum possible duration of the event.

### Algorithm (Applied at Application Layer)

```
Given: DAG with N nodes, E edges
Each task has: estimatedDuration (Duration)

1. Topologically sort the DAG (Kahn's algorithm or DFS)
2. For each task in topological order:
   earliestStart = 0
   For each predecessor P of task:
       earliestStart = max(earliestStart, P.earliestFinish)
   task.earliestStart = earliestStart
   task.earliestFinish = earliestStart + task.estimatedDuration

3. For each task in reverse topological order:
   latestFinish = INFINITY (for leaf nodes, use max(earliestFinish))
   For each successor S of task:
       latestFinish = min(latestFinish, S.latestStart)
   task.latestFinish = latestFinish
   task.latestStart = latestFinish - task.estimatedDuration

4. Critical tasks: tasks where earliestStart == latestStart (no slack)
5. Critical path duration = max(task.earliestFinish) for all leaf nodes
```

### Cache Invalidation

The critical path is cached on the Event aggregate (`events.critical_path_duration`) and
recalculated:
- When a Dependency is added or removed
- When a Task's `estimated_duration` changes
- When a Task is added or removed
- On explicit user request ("Recalculate critical path" button)

**Optimization**: For MVP (< 500 nodes), full recalculation takes < 50ms. Caching is a
premature optimization but the infrastructure (cache column) is in place.

---

## 5. Graph Mutation Rules

### Allowed Mutations

| Operation | Rule |
|---|---|
| **Add Task** | New node with no edges. Must provide name. Status = PENDING. |
| **Delete Task** | Only if task has zero incoming AND zero outgoing edges. Otherwise reject. (Cascade delete is dangerous — consider soft-delete post-MVP.) |
| **Add Edge** | New dependency. Must pass cycle detection. predecessorId ≠ successorId. |
| **Remove Edge** | Always allowed. Removes dependency constraint. |
| **Update Task Duration** | Always allowed. Invalidates critical path cache. |
| **Reassign Task** | Change TaskAssignment. Always allowed. |

### Disallowed Mutations (MVP)

| Operation | Reason |
|---|---|
| Delete task with dependents | Would orphan successor tasks or break the graph. User must remove edges first. |
| Add edge creating a cycle | Violates DAG invariant. Rejected with clear error message. |
| Add duplicate edge | Rejected by UNIQUE constraint on (predecessor_id, successor_id). |

---

## 6. Graph Rendering (Frontend)

The visual DAG editor displays nodes (Tasks) and edges (Dependencies) in a flow layout.
For the frontend implementation, the graph is loaded as:

```typescript
interface EventGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface GraphNode {
  id: string;
  label: string;
  status: TaskStatus;
  position: { x: number; y: number };
  estimatedDuration?: string; // ISO 8601 duration
}

interface GraphEdge {
  id: string;
  source: string;  // predecessor task ID
  target: string;  // successor task ID
  dependencyType: DependencyType;
}

interface CriticalPath {
  taskIds: string[];
  totalDuration: string; // ISO 8601 duration
}
```

The frontend renders this using a DAG layout library (e.g., dagre, cytoscape, or React Flow).
The backend provides the graph structure; the frontend handles layout and rendering.
