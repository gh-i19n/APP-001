# ADR-003: Access-scoped event catalog snapshot and actions

## Context

The event catalog used the latest 100 created events to calculate active counts and upcoming dates. Older events could contain the nearest date or change the counts. The directory also rendered lifecycle action menus without the row's effective permission, while the server checked each mutation. Portfolio widgets discarded successful source data when another source failed.

## Decision

- `GET /api/v1/events/portfolio-snapshot?asOf=YYYY-MM-DD` returns counts and the nearest three upcoming events across the complete set visible to the current organization member. The caller supplies its local calendar date; the response echoes it. The server applies the same organization and team visibility rule as the event list.
- `GET /api/v1/events` includes additive `myPermissions` data for each row. The UI uses these capabilities to present only actions the actor may take; the existing server authorization remains decisive.
- Event creation requires the existing `events.create` organization claim. Deletion keeps the existing `MANAGE_TEAM` action permission and API support for unstarted planning events. Completed and cancelled events may also be deleted even if their graph is locked; graph-locked active events require cancellation first. The catalog keeps its close-first interaction. Closing and cancelling use the existing `APPROVE_PLAN` action permission.
- Portfolio and collaboration sources retain their own loading, error, and retry states. A source failure does not hide data successfully loaded from another source.
- The recent event attention list remains explicitly limited to the latest 100 visible events. Its empty message states this scope. Counts and upcoming dates have complete visible-event scope.

## Consequences

The snapshot endpoint adds several tenant-scoped count queries and a nearest-date query per refresh. The existing organization/status index supports filtering; query plans should be checked against representative large portfolios before adding a new index. The new list field is additive for existing consumers. The catalog no longer describes its role-dependent directory as a personal ownership list. No database schema change is required.
