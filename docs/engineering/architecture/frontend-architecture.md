# Frontend Architecture

See [`system-overview.md`](./system-overview.md) for the top-level picture. This document covers the frontend (`client/apps/eventorch-app/`, shared UI in `client/packages/ui/`) in detail.

## Next.js App Router structure

Route folders under `app/(dashboard)/events/[eventId]/` mirror the 5C lifecycle almost 1:1 (`concept/`, `coordination/`, `control/`, `culmination/`, `closeout/`), plus cross-cutting routes (`people/`, `documents/`, `my-work/`). Every `page.tsx` is intentionally thin — it renders a component imported from the corresponding feature module's `_views/` directory, which owns the actual page body and orchestration.

`_views/` is underscore-prefixed specifically so Next's file-system router ignores it — it can live inside `src/modules/` without becoming an accidental route. It's distinct from `components/` (small reusable pieces used across multiple views) and `services/`/`hooks/` (the data layer, below).

## The service → hook → query-key pipeline

Every piece of server data in the app flows through the same three-layer pipeline, with no exceptions found in a full spot-check of the catalog and collaboration modules:

1. **`HttpAdapter`** (`src/lib/http/http-adapter.ts`) — a thin wrapper around a shared Axios instance exposing `get/post/patch/put/delete`, with uniform error handling: Axios errors are caught and normalized into a consistent `HttpResponse<T> | undefined` shape rather than thrown, so callers always branch on a response envelope.
2. **Per-domain service classes** (`src/modules/events/services/*.service.ts`) — e.g. `CollaborationService`, `BudgetService`, `ApprovalService`. Each is a plain class taking an injected `HttpAdapter`, with one method per backend endpoint, piping the response through a local `unwrap<T>()` helper that throws a typed error if the backend's `ApiResponse` envelope reports failure.
3. **`createServiceHooks<TService>()`** (`src/lib/react-query/use-service-query.ts`) — a generic factory that resolves a DI-registered service instance and returns bound `useServiceQuery` / `useSuspenseServiceQuery` / `useServiceMutation` hooks. Mutations declare their cache-invalidation targets declaratively (`invalidateQueries: (data, variables) => queryKey[]`), keeping invalidation colocated with the mutation instead of scattered across call sites.

Feature hook files (e.g. `src/modules/events/hooks/use-collaboration.ts`, 16 exported hooks) are then a thin final layer: each exported hook is one `useServiceQuery`/`useServiceMutation` call referencing a key from the centralized registry.

**Zero raw `fetch()` calls** were found outside the two legitimate BFF boundary points (`app/api/auth/*` Next.js Route Handlers, which genuinely need to talk to the Spring backend server-side).

## Query key registry

`src/lib/react-query/query-keys.ts` defines a single `queryKeyRegistry`, namespaced by domain (`events`, `planning`, `collaboration`, `corporate`, `organizations`, ...), with typed factory functions returning `as const` tuples:

```ts
collaboration: {
  myWork: (eventId: string) => ["collaboration", eventId, "my-work"] as const,
  myWorkOrg: () => ["collaboration", "org", "my-work"] as const,
  // ...
}
```

The convention — `[domain, ...scoping-ids, ...sub-resource]`, with an `...Org` suffix distinguishing organization-wide queries from event-scoped ones — means every cache key in the app is discoverable from one file, and mutation invalidation targets are always references to the same factory functions used by the queries they invalidate, not hand-typed string arrays that can drift.

## Component discipline: `@eventorch/ui`

All UI is required to compose from `@eventorch/ui` (`client/packages/ui/src/`), which holds ~59 shadcn/ui-based primitives (`button`, `dialog`, `data-table`, `form`, etc.) plus higher-order compositions in `lib/` (a full `DataTable` with pagination/sorting, a `Gantt` chart with its own scale-calculation unit tests, a domain-agnostic `FormField`, a `useMultistepForm` hook). Feature modules are only permitted to wire domain data to these primitives, not reinvent base UI — a rule that held up in a spot-check of the catalog and navigation views, with two documented exceptions tracked in [`../recommendations.md`](../recommendations.md).

## Forms & validation

The dominant stack is `react-hook-form` + `zodResolver` + `zod`, but the events module currently layers a second, custom JSON-schema-like field-metadata system (`form-schemas.ts`) on top for driving field order/labels/options, plus a third fully hand-rolled validator for dynamic, server-driven clarification-answer fields (`resolution-schema.ts`). The third is arguably justified by genuinely dynamic field shapes; the overlap between the first two is flagged in [`../recommendations.md`](../recommendations.md) as a consolidation opportunity.

---
See [`../workflows/`](../workflows/) for how these pieces combine into end-to-end workflows, and [`../recommendations.md`](../recommendations.md) for known gaps (a couple of raw-element and arbitrary-Tailwind-value violations of the component/styling discipline described above).
