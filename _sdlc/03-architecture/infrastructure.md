# Infrastructure Blueprint

_Production infrastructure design for the Event Orchestrator Platform._

---

## Infrastructure Overview

```
                              ┌──────────────┐
                              │   Cloudflare │
                              │  (DNS + CDN) │
                              └──────┬───────┘
                                     │
                              ┌──────▼───────┐
                              │  Nginx/Envoy │
                              │ (Reverse Proxy│
                              │  + TLS term) │
                              └──────┬───────┘
                                     │
                    ┌────────────────┼────────────────┐
                    │                │                │
            ┌───────▼──────┐ ┌──────▼──────┐ ┌───────▼──────┐
            │ Next.js Web  │ │  Spring API │ │   Worker    │
            │ (Docker)     │ │  (Docker)   │ │  (Docker)   │
            └──────────────┘ └──────┬──────┘ └───────┬──────┘
                                    │                │
                    ┌───────────────┼────────────────┼───────────────┐
                    │               │                │               │
            ┌───────▼──────┐ ┌──────▼──────┐ ┌───────▼──────┐ ┌──────▼──────┐
            │ PostgreSQL   │ │    Redis    │ │  RabbitMQ   │ │   MinIO     │
            │    (DB)      │ │  (Cache +   │ │  (Queue)    │ │ (Object     │
            │              │ │   Pub/Sub)  │ │             │ │  Storage)   │
            └──────────────┘ └─────────────┘ └─────────────┘ └─────────────┘
```

## Component Details

### Compute

| Component | Tech | Sizing (MVP) | Sizing (Growth) | Notes |
|---|---|---|---|---|
| **Web Frontend** | Next.js 14, Node.js 20 | 1 container, 512MB RAM | 2+ containers behind LB | SSR with ISR for static pages. CDN for static assets. |
| **API Server** | Java 21, Spring Boot 3.x | 1 container, 1GB RAM | 2+ containers behind LB | Stateless. Session in Redis. JVM heap: 512MB. |
| **Background Worker** | Java 21, Spring Boot | 1 container, 512MB RAM | 2+ containers (partitioned queues) | Consumes RabbitMQ. Handles email, scheduled tasks. |
| **Database** | PostgreSQL 16 | 1 instance, 2 vCPU, 4GB RAM | Read replicas for reporting | 100GB SSD. Daily backups. |
| **Cache** | Redis 7 | 1 instance, 1GB RAM | Redis Cluster or Sentinel | Maxmemory policy: allkeys-lru. |
| **Queue** | RabbitMQ 3.x | 1 instance, 512MB RAM | Clustered with mirrored queues | Durable queues. Dead letter exchange for failed messages. |
| **Object Storage** | MinIO (dev) / S3 (prod) | Local disk for MVP | S3-compatible | Document uploads, event artifacts. |

### Networking

```
External ── Cloudflare DNS ── Nginx :443 ─┬── Next.js :3000
                                          ├── API :8080
                                          └── API :8080/ws (WebSocket)

Internal ── API :8080 ──┬── PostgreSQL :5432
                         ├── Redis :6379
                         └── RabbitMQ :5672
              Worker ──┬── PostgreSQL :5432
                        ├── RabbitMQ :5672
                        └── SMTP :587 (SendGrid)
```

**Firewall**: Only Nginx exposed to internet. All other services on internal Docker network.

### Docker Compose (Local Dev / Single-Server Deploy)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: eventorch
      POSTGRES_USER: eventorch
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    ports:
      - "6379:6379"

  rabbitmq:
    image: rabbitmq:3-management-alpine
    environment:
      RABBITMQ_DEFAULT_USER: eventorch
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD}
    ports:
      - "5672:5672"
      - "15672:15672"

  api:
    build: ./server
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://postgres:5432/eventorch
      SPRING_DATASOURCE_USERNAME: eventorch
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD}
      SPRING_REDIS_HOST: redis
      SPRING_RABBITMQ_HOST: rabbitmq
      JWT_SECRET: ${JWT_SECRET}
    ports:
      - "8080:8080"
    depends_on: [postgres, redis, rabbitmq]

  worker:
    build: ./server
    command: java -jar worker.jar
    environment:
      # Same as API
    depends_on: [postgres, redis, rabbitmq]

  web:
    build: ./client
    environment:
      NEXT_PUBLIC_API_URL: http://api:8080
      NEXT_PUBLIC_WS_URL: ws://api:8080/ws
    ports:
      - "3000:3000"
    depends_on: [api]

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./certs:/etc/nginx/certs
    depends_on: [web, api]

volumes:
  pgdata:
```

### Environment Variables

| Variable | Scope | Description |
|---|---|---|
| `DB_URL` | API, Worker | PostgreSQL JDBC URL |
| `DB_USERNAME` | API, Worker | Database user |
| `DB_PASSWORD` | API, Worker | Database password (from secret manager) |
| `REDIS_HOST` | API | Redis hostname |
| `REDIS_PASSWORD` | API | Redis password (if auth enabled) |
| `RABBITMQ_HOST` | API, Worker | RabbitMQ hostname |
| `RABBITMQ_USERNAME` | API, Worker | RabbitMQ user |
| `RABBITMQ_PASSWORD` | API, Worker | RabbitMQ password |
| `JWT_SECRET` | API | HMAC-SHA256 signing key |
| `JWT_EXPIRY` | API | Token expiry (default: 15min) |
| `REFRESH_TOKEN_EXPIRY` | API | Refresh token expiry (default: 7d) |
| `SENDGRID_API_KEY` | Worker | Email delivery API key |
| `SENTRY_DSN` | API, Worker, Web | Error tracking DSN |
| `LOG_LEVEL` | API, Worker | Logging level (INFO, DEBUG, etc.) |

### Kubernetes Readiness (Post-MVP)

The infrastructure is designed for Kubernetes migration:
- All services are Dockerized with health checks
- Stateless API containers (session in Redis)
- Readiness/liveness probes on `/actuator/health`
- Configuration via environment variables (K8s ConfigMap/Secrets)
- Horizontal Pod Autoscaling readiness (CPU/memory metrics via Micrometer)
- Helm charts to be created at Growth phase
