# Scalability & Resiliency Strategy

---

## Scalability

### Horizontal Scaling — Application Tier

The API server is **stateless** — all session state in Redis, all persistent state in PostgreSQL.
This enables horizontal scaling by adding more API containers behind a load balancer.

| Scaling Trigger | Metric | Threshold |
|---|---|---|
| **CPU** | Container CPU utilization | > 70% sustained for 5 minutes |
| **Request rate** | Requests/second | > 80% of tested capacity |
| **WebSocket connections** | Concurrent connections | > 80% of tested capacity per instance |
| **Response latency** | P95 latency | > 2× baseline |

**Sticky sessions**: NOT required — JWT token carries identity, Redis carries session context.
Any API instance can handle any request. WebSocket connections ARE sticky (STOMP sessions are
instance-local), but Redis Pub/Sub fans out messages to all instances.

### Database Scaling

| Phase | Strategy | Rationale |
|---|---|---|
| **MVP** | Single PostgreSQL instance | 50 tenants, < 100 concurrent users. More than sufficient. |
| **Growth** | Read replicas for reporting/analytics queries | Separate analytical workload from operational workload |
| **Scale** | Connection pooling (PgBouncer), table partitioning by tenant_id | High connection count, large tables |
| **Enterprise** | Physical tenant isolation (dedicated DB per large tenant) | Regulatory/compliance requirement |

### WebSocket Scaling

```
                    ┌──────────────┐
                    │    Nginx     │
                    │ (sticky via  │
                    │  cookie)     │
                    └──┬───┬───┬──┘
                       │   │   │
              ┌────────▼┐ ┌▼───▼┐ ┌────────▼┐
              │ API-1   │ │API-2│ │ API-3   │
              │ (STOMP) │ │     │ │         │
              └──┬──────┘ └──┬──┘ └──┬──────┘
                 │           │       │
                 └───────────┼───────┘
                             │
                    ┌────────▼────────┐
                    │  Redis Pub/Sub  │
                    │  (message fanout)│
                    └─────────────────┘
```

- **Sticky WebSocket connection**: Client connects to one API instance. Nginx routes via
  `connect.sid` cookie for the STOMP upgrade.
- **Message fanout**: When API-1 needs to push to a client connected to API-2, it publishes to
  Redis Pub/Sub channel. API-2 receives and relays to the client's WebSocket session.
- **Fallback**: If WebSocket unavailable, client polls REST API every 5s (graceful degradation).

### Event Graph Scaling

DAG performance at different graph sizes:

| Graph Size | Cycle Detection | Critical Path | Propagation | Strategy |
|---|---|---|---|---|
| < 100 nodes | < 5ms | < 10ms | < 10ms | All in-memory, synchronous |
| 100–500 nodes | < 10ms | < 50ms | < 50ms | In-memory, synchronous. Cached critical path. |
| 500–2,000 nodes | < 50ms | < 200ms | < 200ms | Pre-computed propagation on write. Lazy critical path. |
| 2,000–10,000 nodes | < 200ms | < 1s | Async via RabbitMQ (non-blocking) | Async propagation. Cached graph partitions. |

**MVP target**: < 500 nodes. All operations synchronous. No async propagation needed.

---

## Resiliency

### Failure Modes & Mitigations

| Failure Mode | Impact | Detection | Mitigation |
|---|---|---|---|
| **Database down** | All writes fail, reads fail | Health check fails → PagerDuty alert | Read replicas available (Growth). Automated failover (Scale). |
| **Redis down** | Sessions lost (users re-login), cache misses, Pub/Sub offline | Health check | Redis Sentinel for auto-failover. WebSocket fallback to polling on Redis failure. |
| **RabbitMQ down** | Async tasks delayed (email, notifications) | Queue depth alert, worker health | Durable queues survive restart. Messages re-queued. |
| **API instance crash** | WebSocket connections to that instance drop | Load balancer health check removes instance | Kubernetes auto-restart. Client reconnects with backoff. |
| **High memory (memory leak)** | API degrades, OOM kill | JVM heap metrics → alert | Auto-restart. Heap dump analysis for root cause. |
| **Slow query (N+1 or missing index)** | P95 latency spike | APM (Micrometer + Grafana) | Query plan analysis. Add index or refactor query. |
| **WebSocket disconnection flood** | All clients reconnect simultaneously | Connection rate spike | Exponential backoff on client. Rate-limit WebSocket upgrades. |

### Retry & Idempotency

| Operation | Retry Strategy | Idempotency Guarantee |
|---|---|---|
| **Task status transition** | No retry on API. Client retries on network error (idempotent). | Idempotent: status transition validates current state. Duplicate `IN_PROGRESS → COMPLETED` is a no-op. |
| **Email sending** | Worker retries 3× with exponential backoff (1min, 5min, 15min) | Deduplication by notification ID. SendGrid handles delivery retry. |
| **Notification creation** | Worker retries 3× | Idempotent: unique constraint on `(user_id, entity_type, entity_id, type)` prevents duplicates. |
| **Critical path recalculation** | No retry (read-only operation). Re-triggered by next state change. | Always computes fresh — no stale data risk. |

### Graceful Degradation

| Scenario | Degraded Behavior |
|---|---|
| **RabbitMQ unavailable** | Notifications queued in-memory (bounded buffer). Emails delayed. In-app notifications work (synchronous). Audit records unaffected. |
| **Redis unavailable** | Sessions lost — users must re-authenticate. WebSocket → polling fallback. Rate limiting disabled (fail open). Cache misses → direct DB queries. |
| **Email provider down** | Emails queued. Worker retries with backoff. In-app notifications delivered. |
| **High DB load** | Read-only mode for non-critical endpoints. Dashboard loads cached data. Writes throttled. |

### Backup & Recovery

| Data | Backup Frequency | Retention | RPO | RTO |
|---|---|---|---|---|
| PostgreSQL | Daily full + WAL archiving (continuous) | 30 days | 1 hour (point-in-time to last WAL archive) | 4 hours |
| Redis | Not backed up (cache + sessions — ephemeral) | N/A | N/A | N/A (rebuild from DB) |
| RabbitMQ | Not backed up (messages are transient) | N/A | N/A | N/A |

### Disaster Recovery Test

Quarterly DR drill: restore latest PostgreSQL backup to a clean instance, verify data integrity,
verify application starts and serves traffic against the restored database.
