# Scalability & Resiliency Strategy

---

> Current implementation note (2026-05-18): the active dev/runtime baseline is one Spring Boot API
> process, one Next.js app, and PostgreSQL. Redis, RabbitMQ, WebSocket fanout, workers, Kubernetes,
> and Prometheus/OTel health signals below are target-state strategies, not current requirements.

## Scalability

### Horizontal Scaling — Application Tier

The API server should remain horizontally scalable. Currently, persistent state is in PostgreSQL
and auth uses JWT plus persisted refresh-token records. Redis is not an active session dependency.

| Scaling Trigger | Metric | Threshold |
|---|---|---|
| **CPU** | Container CPU utilization | > 70% sustained for 5 minutes |
| **Request rate** | Requests/second | > 80% of tested capacity |
| **WebSocket connections** | Concurrent connections | > 80% of tested capacity per instance |
| **Response latency** | P95 latency | > 2× baseline |

**Sticky sessions**: not required for current REST API calls. If WebSocket/STOMP is reintroduced,
connection stickiness/fanout must be designed and tested as part of that feature.

### Database Scaling

| Phase | Strategy | Rationale |
|---|---|---|
| **MVP** | Single PostgreSQL instance | 50 tenants, < 100 concurrent users. More than sufficient. |
| **Growth** | Read replicas for reporting/analytics queries | Separate analytical workload from operational workload |
| **Scale** | Connection pooling (PgBouncer), table partitioning by tenant_id | High connection count, large tables |
| **Enterprise** | Physical tenant isolation (dedicated DB per large tenant) | Regulatory/compliance requirement |

### WebSocket Scaling (Deferred)

The following strategy applies only after server-side real-time infrastructure is reintroduced.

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
| 2,000–10,000 nodes | < 200ms | < 1s | Deferred worker/broker strategy | Async propagation only after broker/worker is implemented. |

**MVP target**: < 500 nodes. All operations synchronous. No async propagation needed.

---

## Resiliency

### Failure Modes & Mitigations

| Failure Mode | Impact | Detection | Mitigation |
|---|---|---|---|
| **Database down** | All writes fail, reads fail | Health check fails → PagerDuty alert | Read replicas available (Growth). Automated failover (Scale). |
| **Redis down** | No current runtime impact because Redis is not active | N/A | Add detection/mitigation when Redis is reintroduced. |
| **RabbitMQ down** | No current runtime impact because RabbitMQ is not active | N/A | Add queue-depth alerting when broker-backed work is implemented. |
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
| **RabbitMQ unavailable** | No current runtime impact; broker-backed work is deferred. |
| **Redis unavailable** | No current runtime impact; Redis-backed cache/session/fanout is deferred. |
| **Email provider down** | Emails queued. Worker retries with backoff. In-app notifications delivered. |
| **High DB load** | Read-only mode for non-critical endpoints. Dashboard loads cached data. Writes throttled. |

### Backup & Recovery

| Data | Backup Frequency | Retention | RPO | RTO |
|---|---|---|---|---|
| PostgreSQL | Daily full + WAL archiving (continuous) | 30 days | 1 hour (point-in-time to last WAL archive) | 4 hours |
| Redis | Deferred, not active | N/A | N/A | N/A |
| RabbitMQ | Deferred, not active | N/A | N/A | N/A |

### Disaster Recovery Test

Quarterly DR drill: restore latest PostgreSQL backup to a clean instance, verify data integrity,
verify application starts and serves traffic against the restored database.
