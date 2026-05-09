# ADR-005 — Real-Time Infrastructure

**Status**: Accepted
**Date**: 2026-05-08

## Context

The Event Orchestrator Platform requires real-time state synchronization:
- When a task status changes, all connected clients viewing that event must see the update
  within 500ms
- Multiple users may be collaborating on the same event simultaneously
- Future: collaborative editing of the DAG graph (multiple users adding/connecting tasks)

Options evaluated: WebSocket (STOMP) vs Server-Sent Events (SSE) vs polling.

## Options Considered

### Option A — WebSocket + STOMP Protocol

- Bidirectional communication (server can push, client can send)
- STOMP provides topic-based pub/sub, message acknowledgement, and heartbeats
- Spring WebSocket + STOMP support is mature
- Multiple API instances require Redis Pub/Sub fanout
- Browser support: all modern browsers
- Requires sticky sessions for STOMP (connection is stateful per instance)

### Option B — Server-Sent Events (SSE)

- Unidirectional (server → client only)
- Simpler than WebSocket — standard HTTP, auto-reconnect
- Limited to text/event-stream
- No built-in topic routing (must implement at application layer)
- Browser support: all modern browsers except IE
- No sticky session requirement (HTTP is stateless)

### Option C — Polling (HTTP)

- Simplest implementation
- Client polls REST API every N seconds
- Wastes bandwidth and server resources
- High latency (up to polling interval, typically 5–30s)
- No server push capability

## Decision

**Option A — WebSocket + STOMP**

## Rationale

1. **Bidirectional needed in future** — MVP needs server→client push. But Growth phase will add
   collaborative DAG editing (client→server via WebSocket for low-latency graph mutations).
   WebSocket supports both directions natively.

2. **Topic-based routing** — STOMP's topic model maps directly to our domain: events have
   dedicated topics (`/topic/events/{id}`). SSE would require building this routing ourselves.

3. **Heartbeat and connection management** — STOMP provides built-in heartbeats for connection
   health monitoring. SSE relies on the HTTP connection which can silently drop.

4. **Spring WebSocket maturity** — Spring's WebSocket/STOMP support includes authentication
   integration (JWT in CONNECT frame), message interception, and Redis-backed broker for
   multi-instance deployment.

5. **Reconnection with backoff** — STOMP over WebSocket allows the client to detect disconnection
   and reconnect with exponential backoff. SSE auto-reconnects but without backoff control.

6. **Fallback to SSE** — If WebSocket connection fails (corporate firewall blocking), the
   client falls back to SSE or polling. The API supports all three protocols.

## Architecture

```
Client (Browser)
    │
    │ STOMP over WebSocket (primary)
    │
    ▼
┌─────────────────────────────────┐
│  Spring WebSocket Endpoint      │
│  /ws                            │
│  ┌───────────────────────────┐  │
│  │ STOMP Broker (in-memory)  │  │
│  │ ┌───────────────────────┐ │  │
│  │ │ Topic Router          │ │  │
│  │ │ /topic/events/{id}/*  │ │  │
│  │ │ /topic/notif/{uid}    │ │  │
│  │ └───────────────────────┘ │  │
│  └───────────┬───────────────┘  │
└──────────────┼──────────────────┘
               │
               │ Redis Pub/Sub (multi-instance fanout)
               │
┌──────────────┼──────────────────┐
│              ▼                  │
│  Redis Pub/Sub Channels:        │
│  event:{id}:state               │
│  event:{id}:task:{tid}          │
│  event:{id}:dashboard           │
│  notification:{uid}              │
└─────────────────────────────────┘
```

## Consequences

### Positive
- Real-time state sync at < 500ms latency
- Topic-based routing aligns with domain model
- Bidirectional for future collaborative editing
- Spring WebSocket integrates with Spring Security (JWT auth on CONNECT)

### Negative
- More complex than SSE or polling
- Requires sticky sessions for STOMP connections in multi-instance deployment
- Redis Pub/Sub required for multi-instance (adds operational dependency)
- WebSocket connections are long-lived — connection pool management needed

### Mitigations
- Fallback to SSE/polling on WebSocket failure
- Sticky session via Nginx `connect.sid` cookie (simple config)
- Redis already in stack for caching — no new infrastructure
- Connection limit via Tomcat/Netty configuration + monitoring

## SSE/Polling Fallback (Client-Side)

```typescript
// Connection priority: WebSocket > SSE > Polling
const transports = [
  { type: 'websocket', url: '/ws' },
  { type: 'sse', url: '/api/v1/events/{id}/stream' },
  { type: 'polling', url: '/api/v1/events/{id}/state', interval: 5000 },
];

function connect(transport) {
  try {
    return establishConnection(transport);
  } catch {
    return connect(nextTransport);
  }
}
```

## Related Decisions

- ADR-004 — Database Selection
- Infrastructure Blueprint
