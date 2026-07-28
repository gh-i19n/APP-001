---
name: verify
description: How to launch and drive Eventorch locally to verify backend/API changes end-to-end (build, run, authenticate, exercise event APIs).
---

# Eventorch — runtime verification recipe

## Backend

- JDK: `JAVA_HOME=/opt/jdk-21.0.11+10`
- Run on a spare port (8080 often holds a stale IDE instance):
  `cd server && JAVA_HOME=/opt/jdk-21.0.11+10 SERVER_PORT=8081 ./gradlew bootRun`
- Postgres runs in docker as `server-postgres-1` (host port 5433). Direct SQL:
  `docker exec server-postgres-1 psql -U eventorch -d eventorch -c "..."`
  (role `postgres` does not exist — use `eventorch`.)
- Flyway state: `select version, description, success from flyway_schema_history order by installed_rank desc`.
- **Uploaded-file storage is shared with the real dev instance by default** —
  `eventorch.storage.local.base-dir` defaults to `./data/uploads`, resolved
  from the working directory, so an 8081 test run and the real 8080 instance
  write to the *same* directory on disk unless overridden. Always launch the
  disposable instance with its own isolated storage dir, e.g.:
  `EVENTORCH_STORAGE_DIR=/tmp/claude-scratch-uploads SERVER_PORT=8081 ./gradlew bootRun`.
  Never `rm -rf` the default `data/uploads` path as a "cleanup" step — it may
  contain real files from the dev instance, not just test artifacts, and
  there is no backup. (Learned the hard way: a blanket cleanup once deleted
  a real uploaded brief document.)

## Auth (get tokens without the UI)

- Register a fresh org+admin: `POST /api/v1/authentication/register`
  `{email, password (min 8), firstName, lastName, organizationName}` → `data.accessToken`.
- Login: `POST /api/v1/authentication/login` `{email, password}`.
- Add a second org user: `POST /api/v1/organization/members`
  `{firstName, lastName, email, role}` — they get a random unknowable password;
  to log in as them, copy the admin's `password_hash` onto their `eventorch.users` row.

## Event-scoped APIs — RBAC gotcha

- Every `/api/v1/events/{id}/...` route is guarded by `@eventPerms`:
  ORG_ADMIN passes everything; any other user needs an `event_team_members`
  row. Add via `POST /api/v1/events/{eventId}/team`
  `{userId, name, email, role, orgType: INTERNAL|AGENCY|VENDOR|FREELANCER,
  layer: GOVERNANCE|PLANNING|DELIVERY, eventRole: LEAD_PLANNER|WORKSTREAM_LEAD|SERVICE_OWNER|COLLABORATOR}`.
  Invalid enum values return 500, not 400.
- COLLABORATOR has only READ+COMMENT — work-item mutations need EDIT_PLAN
  (WORKSTREAM_LEAD or above).

## Useful surfaces

- Create event: `POST /api/v1/events` `{name, description, startDate}` — auto-starts CONCEPT.
- Collaboration: `/api/v1/events/{id}/collaboration/` — `my-work`, `work-items`
  (POST/PATCH, PATCH takes `expectedVersion` → 409 on staleness), `notifications`,
  `notifications/{nid}/read`, `notifications/read-all`,
  `conversations/{contextType}/{contextId}/comments`.
- Stage gates: `PATCH /api/v1/events/{id}/stages/{STAGE}/start|ready|complete`.

## Seeding a Concept-ready event (skip the setup grind)

`./server/scripts/seed-concept-ready-event.sh ["Event name"] [owner-email]`
mints an event whose Plan foundation gate is already 6/8 green — brief
confirmed, Big Idea approved, baseline, objectives, scope, no open questions —
leaving only **Budget estimate accepted** and **Client approval granted** open.
Prints the id, slug, and a link straight to `/concept/approval`. Re-runnable;
each run creates a new event and touches nothing existing. Requires only the
Postgres container, not a running backend. Owner defaults to
`kinxly@gmail.com` and must be an existing user in an organization.

Note: deleting a seeded event does **not** delete its
`corporate_event_plans` row — that FK is `ON DELETE SET NULL`, so cleanup
leaves an orphan plan behind unless you delete the plan too.

## Frontend

- `cd client && pnpm --filter eventorch dev` — expects `NEXT_PUBLIC_API_URL`
  in `apps/eventorch-app/.env.local` (points at the backend port).
- Chrome DevTools browser connector is not installed in this environment;
  client-rendered UI (e.g. the notification bell) can't be observed headlessly —
  verify at the API and say so.
