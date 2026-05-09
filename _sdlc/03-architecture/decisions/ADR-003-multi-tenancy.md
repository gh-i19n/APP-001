# ADR-003 — Multi-Tenancy Strategy

**Status**: Accepted
**Date**: 2026-05-08

## Context

The Event Orchestrator Platform is a commercial B2B SaaS product. Multiple organizations
(tenants) will use the platform simultaneously. Each tenant's data must be completely isolated
from all others. A data leak between tenants is a catastrophic failure that would destroy trust
and potentially violate compliance requirements (GDPR, etc.).

Three strategies were evaluated: **Database-per-tenant**, **Schema-per-tenant**, and
**Shared-database with logical isolation**.

## Options Considered

### Option A — Database-Per-Tenant

- Separate PostgreSQL database per tenant
- Strongest isolation — impossible to accidentally cross tenant boundaries
- Independent backup/restore per tenant
- Independent scaling per tenant (high-value tenants get dedicated resources)
- High operational overhead: managing N databases (migrations, backups, connection pools)
- Expensive at small scale (many small databases = overhead)

### Option B — Schema-Per-Tenant

- Single PostgreSQL instance, separate schema per tenant
- Good isolation at SQL level
- Single connection pool (with schema switching)
- Complex migrations (must run against every schema)
- PostgreSQL has practical limits on number of schemas

### Option C — Shared Database + Logical Isolation

- Single database, all tenants share tables, `tenant_id` column on every table
- Application-layer filtering (`WHERE tenant_id = ?`) on every query
- PostgreSQL Row-Level Security (RLS) as defense-in-depth
- Single connection pool, single migration path
- Lowest operational overhead
- Risk: a missing `WHERE tenant_id = ?` is a data leak
- Risk: noisy neighbor (one tenant's heavy usage affects others)

## Decision

**Option C — Shared Database + Logical Isolation for MVP and Growth phases.
Evaluate Option A at Scale phase when individual tenant isolation or resource guarantees
become hard requirements for enterprise contracts.**

## Rationale

1. **Team capacity** — 2 people. Managing N databases (migrations, connection pools, backups)
   is operational overhead we cannot afford. Shared database = one migration, one backup, one
   connection pool.

2. **MVP scale** — Target is 50 paid accounts in the first 12 months. At 50 tenants, the
   overhead of database-per-tenant vastly outweighs the isolation benefit.

3. **Defense in depth** — We implement three-layer isolation:
   - **Layer 1**: Spring Security filter extracts tenant context from JWT and sets it on the
     request thread
   - **Layer 2**: Repository base class automatically appends `WHERE tenant_id = ?` — no
     developer can forget
   - **Layer 3**: PostgreSQL Row-Level Security as a safety net (any query without correct
     tenant_id returns zero rows)

4. **Migration path** — If we later need database-per-tenant, we can shard by tenant_id range
   with a routing layer. The application code doesn't change — the tenant context is already
   threaded through every request.

## Implementation

### Tenant Context

```java
@Component
@RequestScope
public class TenantContext {
    private String tenantId;

    public String getTenantId() {
        if (tenantId == null) throw new TenantNotResolvedException();
        return tenantId;
    }
}
```

### Security Filter

```java
@Component
public class TenantFilter extends OncePerRequestFilter {
    protected void doFilterInternal(HttpServletRequest request, ...) {
        String tenantId = extractFromJwt(request);
        tenantContext.setTenantId(tenantId);
        filterChain.doFilter(request, response);
    }
}
```

### Repository Enforcement

All repositories extend a base that automatically enforces tenant scoping:

```java
public abstract class TenantAwareRepository<T> {
    @PersistenceContext
    protected EntityManager em;

    protected <T> TypedQuery<T> query(String jpql, Class<T> clazz) {
        // Automatically append tenant filter
        String tenantJpql = injectTenantFilter(jpql);
        TypedQuery<T> q = em.createQuery(tenantJpql, clazz);
        q.setParameter("tenantId", tenantContext.getTenantId());
        return q;
    }
}
```

### Row-Level Security (PostgreSQL)

```sql
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON events
    USING (tenant_id = current_setting('app.tenant_id')::UUID);
```

## Consequences

### Positive
- Zero operational overhead for multi-tenancy at MVP scale
- Single migration path — no risk of schema drift between tenants
- Defense in depth catches query bugs before they become data leaks

### Negative
- Noisy neighbor problem — one tenant running a 10,000-node DAG critical path calculation
  could starve other tenants' queries
- A bug in tenant context resolution could be catastrophic (wrong tenant sees wrong data)
- Cannot provide "dedicated database" as an enterprise selling point without significant rework

### Mitigations
- Connection pooling with fair queuing (HikariCP)
- Rate limiting at the API gateway per tenant
- Extensive integration tests that assert tenant isolation (try to access Tenant B's data as
  Tenant A)
- If enterprise contracts demand dedicated infrastructure, they pay for a dedicated deployment
  (not just a dedicated database)

## Related Decisions

- ADR-001 — Backend Framework Selection
- ADR-002 — Workflow Execution Strategy
- ADR-004 — Real-Time Infrastructure (upcoming)
