# Non-Functional Scope

## Availability

| Target | Requirement |
|---|---|
| **Platform uptime** | 99.9% (8.76 hours downtime/year) during normal operation |
| **Event execution window uptime** | 99.99% (52.6 minutes downtime/year) during active events |
| **Maintenance windows** | Scheduled, announced 48h in advance, outside business hours |
| **Degraded mode** | Read-only mode available even if write-path is degraded |

## Latency

| Operation | P95 Target | P99 Target |
|---|---|---|
| Page load (initial) | < 2 seconds | < 3 seconds |
| API response (read) | < 200ms | < 500ms |
| API response (write) | < 500ms | < 1 second |
| Real-time state propagation | < 500ms from write to all connected clients | < 2 seconds |
| DAG dependency resolution | < 1 second for graphs up to 1,000 nodes | < 5 seconds for graphs up to 10,000 nodes |
| Critical path calculation | < 2 seconds for graphs up to 1,000 nodes | < 10 seconds for graphs up to 10,000 nodes |
| Notification delivery (email) | < 30 seconds after trigger | < 5 minutes |

## Throughput

| Metric | Target |
|---|---|
| Concurrent users per event | 50 (MVP), 500+ (Scale) |
| Concurrent events per tenant | 5 (MVP), 50+ (Scale) |
| Tasks per event graph | 500 (MVP), 10,000+ (Scale) |
| API requests/second | 100 (MVP), 1,000+ (Scale) |
| WebSocket connections | 500 concurrent (MVP), 10,000+ (Scale) |
| Event log entries per event | 10,000 (MVP), 100,000+ (Scale) |

## Scalability

| Dimension | Strategy |
|---|---|
| **Application tier** | Horizontal scaling via container orchestration (Kubernetes). Stateless services behind a load balancer. |
| **Database** | PostgreSQL with read replicas for read-heavy workloads. Connection pooling. Partitioning for large datasets. |
| **Real-time** | WebSocket tier separated from API tier. Redis Pub/Sub for cross-instance message fanout. |
| **Workflow execution** | Dedicated worker pool for DAG resolution tasks. Async processing via message queue (RabbitMQ/Kafka). |
| **Multi-tenancy** | Logical isolation (tenant_id) at MVP stage. Evaluate physical isolation (separate DBs) at Scale phase. |
| **Caching** | Redis for session, rate limiting, frequent queries. Cache invalidation via write-through or TTL. |

## Security

| Requirement | Detail |
|---|---|
| **Authentication** | JWT-based with refresh token rotation. Password hashing (bcrypt/argon2). |
| **Authorization** | RBAC with roles: `OWNER`, `EDITOR`, `VIEWER` per event. `ORG_ADMIN` for tenant-level management. |
| **Data isolation** | Tenant ID on every query. Row-level security in PostgreSQL as defense-in-depth. |
| **Transport security** | TLS 1.3 for all traffic. HSTS headers. |
| **Input validation** | All inputs validated at API boundary. SQL injection prevention via parameterized queries. XSS prevention via output encoding. |
| **Rate limiting** | Per-user and per-IP rate limiting on auth endpoints. Per-tenant rate limiting on API endpoints. |
| **Secrets management** | All secrets (DB creds, API keys, JWT secrets) from environment/secret manager. Never in code or config. |
| **Dependency scanning** | Automated vulnerability scanning in CI pipeline (Dependabot/Snyk). |

## Data Protection & Compliance

| Requirement | Detail |
|---|---|
| **Encryption at rest** | AES-256 for database storage. Encrypted backups. |
| **Encryption in transit** | TLS 1.3 for all data in motion. |
| **Data residency** | Tenant data stored in region-selected data centers (future). |
| **GDPR compliance** | Right to access, right to deletion, data portability. |
| **Audit trail** | Immutable event log. Cannot be modified or deleted by any user. |
| **Backup** | Daily automated backups with 30-day retention. Point-in-time recovery. |
| **Disaster recovery** | RPO: 1 hour. RTO: 4 hours. Cross-region replication at Scale phase. |

## Observability

| Pillar | Implementation |
|---|---|
| **Logging** | Structured JSON logging (Logback with Logstash encoder on Java side). Correlation IDs across all services. |
| **Metrics** | Prometheus-compatible via Micrometer. Request rate, error rate, latency percentiles, DAG execution time, WebSocket connection count. |
| **Tracing** | OpenTelemetry for distributed tracing. Spans for API requests, DAG resolution, notification dispatch. |
| **Alerting** | Alertmanager/PagerDuty for: error rate spikes, latency degradation, DB connection pool exhaustion, event execution failures. |
| **Health checks** | Liveness and readiness endpoints on all services. |
| **Dashboards** | Grafana dashboards for service health, business metrics (events created, tasks completed), tenant activity. |

## Browser & Device Support

| Target | Support |
|---|---|
| **Browsers** | Latest 2 versions of Chrome, Firefox, Safari, Edge |
| **Mobile web** | Responsive design. Full functionality on tablet (iPad Pro/Air). Degraded but usable on phone. |
| **Mobile native** | Not in MVP. React Native app planned for Scale phase. |
| **Offline** | Not in MVP. Offline-tolerant architecture evaluated at Growth phase. |

## Accessibility

| Standard | Target |
|---|---|
| **WCAG** | WCAG 2.1 Level AA compliance |
| **Screen readers** | ARIA labels, semantic HTML, keyboard navigation |
| **Color contrast** | Minimum 4.5:1 ratio for all text |
| **Keyboard** | All functionality accessible without mouse |

## Performance Budget

| Metric | Budget |
|---|---|
| **First Contentful Paint** | < 1.5 seconds |
| **Largest Contentful Paint** | < 2.5 seconds |
| **Time to Interactive** | < 3 seconds |
| **Total Bundle Size (JS)** | < 300KB gzipped (initial route) |
| **Lighthouse Performance** | > 90 |
