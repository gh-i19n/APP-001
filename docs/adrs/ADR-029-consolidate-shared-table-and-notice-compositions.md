# ADR-029: Consolidate shared table and notice compositions

## Status

Accepted on 28 October 2026.

## Context

The UI package had multiple compositions for the same jobs. `DataTable` was used by one risk-list view without its selection, pagination, reordering, or column-visibility features, while `RecordTable` already served the app's operational lists. `NoticePanel` and `InlineNotice` both presented persistent, illustrated feedback. Several other exported components had no consumers, and some record-table wrappers only forwarded props to primitives.

## Decision

- Keep `RecordTable` as the shared responsive table composition and move the risk list to it. Callers provide record-specific table content; shared table styling stays in the UI package.
- Keep `InlineNotice` as the single persistent notice composition. It supports both prop-based and compound title/description content, tone-matched artwork, actions, accessible roles, and dismissal.
- Share the success-feedback body between `SuccessModal` and `ActionJourneyDialog`.
- Keep `EmptyState` for collection empties and `StateNotice` for page or request outcomes.
- Remove unused or overlapping component APIs, including the unused data-table implementation and unused workflow-control alternatives.
- Do not export raw UI primitives from `@eventorch/ui`; compositions remain their only application-facing route.

## Consequences

The shared UI surface has fewer competing APIs, and notice, table, and success layouts are maintained in one place. Advanced table behavior will be added to the shared table composition when an active workflow requires it. Feature-specific data, permissions, and workflow decisions remain in their owning features.
