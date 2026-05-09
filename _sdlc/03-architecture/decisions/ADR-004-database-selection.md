# ADR-004 — Database Selection

**Status**: Accepted
**Date**: 2026-05-08

## Context

The platform needs a primary data store that supports:
- Complex relational queries (joins across events, tasks, dependencies, resources, actors)
- Recursive graph traversal (DAG dependency resolution via CTEs)
- Temporal overlap detection (resource conflict checking)
- Multi-tenancy with row-level security
- ACID transactions for state change consistency
- Full-text search (future: task/event search)
- Point-in-time recovery and daily backups

Options evaluated: PostgreSQL vs MySQL vs graph databases (Neo4j).

## Options Considered

### Option A — PostgreSQL 16

- Recursive CTEs for DAG traversal
- GiST indexes for temporal overlap queries (`&&` operator on time ranges)
- Row-Level Security for defense-in-depth multi-tenancy
- JSONB for flexible resource attributes
- Full-text search via `tsvector`/`tsquery` (post-MVP)
- Mature ecosystem, proven at scale
- ACID transactions, MVCC

### Option B — MySQL 8.x

- Recursive CTEs supported (8.0+)
- No native temporal overlap index (must use application-level filtering)
- Row-Level Security not supported natively
- JSON support but less mature than PostgreSQL's JSONB
- Weaker GIS/spatial support

### Option C — Neo4j (Graph Database)

- Native graph traversal (no recursive CTEs needed)
- Excellent for 10,000+ node DAG traversal
- Adds operational complexity (separate database, separate backup/migration)
- Weak multi-tenancy support
- Smaller talent pool, less operational experience
- Overkill for MVP scale (500-node graphs)

## Decision

**Option A — PostgreSQL 16**

## Rationale

1. **Recursive CTEs sufficient for MVP scale** — 500-node DAG traversal via recursive CTE
   completes in < 10ms. PostgreSQL can handle up to 10,000-node graphs before performance
   becomes a concern. If we outgrow this, we can adopt a graph DB as a read-optimized secondary
   store for graph queries.

2. **Temporal overlap via GiST indexes** — Resource conflict detection requires checking if
   time ranges overlap. PostgreSQL's `tsrange` type with GiST index and `&&` overlap operator
   handles this natively. MySQL requires manual B-tree range queries.

3. **Row-Level Security** — Enables defense-in-depth for multi-tenant data isolation. Even if
   the application forgets to filter by `tenant_id`, RLS prevents data leakage.

4. **JSONB for resource attributes** — Resources have variable attributes depending on type
   (a Venue has `capacity`, AV Equipment has `wattage`). JSONB with GIN indexing allows
   querying within these attributes without EAV tables.

5. **Single database simplifies operations** — One backup, one migration, one connection pool.
   Adding Neo4j as a secondary store doubles operational burden for marginal benefit at MVP scale.

6. **Migration path to graph DB** — If DAG queries become a bottleneck at 10,000+ nodes,
   we can add Neo4j as a read-replica for graph queries while PostgreSQL remains the system
   of record. The adjacency list model maps cleanly to a graph DB.

## Consequences

### Positive
- Single data store for all domain data — operational simplicity
- Recursive CTEs, temporal overlap, JSONB, and RLS in one system
- Proven at our scale and beyond
- Rich ecosystem (connection pooling, migration tools, monitoring)

### Negative
- Graph traversal at 10,000+ nodes may require optimization or graph DB augmentation
- JSONB queries less type-safe than normalized tables (mitigated by Zod/Java validation)
- RLS adds query planning overhead (negligible at MVP scale)

## Related Decisions

- ADR-001 — Backend Framework Selection
- ADR-002 — Workflow Execution Strategy
- ADR-003 — Multi-Tenancy Strategy
