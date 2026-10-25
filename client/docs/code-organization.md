# Frontend code organisation

The `client` directory is the pnpm/Turborepo frontend workspace. The repository's backend remains independent under `server`.

| Application     | Workspace name       | Development/start port |
| --------------- | -------------------- | ---------------------- |
| Planner         | `@eventorch/planner` | 3003                   |
| Client portal   | `@eventorch/portal`  | 3004                   |
| Supplier portal | `@eventorch/vendor`  | 3008                   |

Each application owns its routes, runtime providers, configuration and workflows:

```text
src/
  app/                  Next.js route entries, metadata, layouts and server handlers
  features/<workflow>/  Components, hooks, services, schemas, types and configuration
  infrastructure/       App-wide session, HTTP, query, realtime and tool setup
  shared/<domain>/      App-local capabilities used by multiple features
```

Create only directories with actual responsibilities. Keep component-local properties beside the component. Put request validation and wire contracts at request boundaries. Query keys live with request services and retain stable identity across all views of the same resource. Configuration and contracts must not import rendering or request services.

The planner separates authentication, onboarding, invitations, organisation, event catalog, event workspace, Concept, delivery packages, service engagements, procurement, budgeting, financial control, risk management, approvals, collaboration, documents, suppliers, run of show, closeout, notifications and settings. The lifecycle presents these canonical capabilities without duplicating them between stages.

| Shared package                 | Responsibility                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| `@eventorch/ui`                | Generic primitives, meaningful visual compositions, neutral visual utilities and styles |
| `@eventorch/icons`             | Semantic exports, typed drawing catalogue and one vendor dependency                     |
| `@eventorch/config`            | Shared public/server environment validation helpers                                     |
| `@eventorch/api`               | Shared wire contracts, response helpers and pure UI capability predicates               |
| `@eventorch/event-documents`   | Shared brief and Big Idea presentation with controlled editor/action interfaces         |
| `@eventorch/public-portals`    | Shared client, vendor, quote-request and concept-review capabilities                    |
| `@eventorch/tool-registry`     | Stable planning-tool extension contract                                                 |
| `@eventorch/tool-venue-rfp`    | Venue RFP tool implementation                                                           |
| `@eventorch/eslint-config`     | Shared lint and architecture import rules                                               |
| `@eventorch/typescript-config` | Strict compiler presets                                                                 |
| `@eventorch/test-utils`        | Existing Vitest setup and utilities                                                     |

Applications never import another application's source. A shared package never imports an application. Import through package exports and declare workspace dependencies in the consuming package.

The UI package uses `primitives` for shadcn building blocks and `components` for reusable compositions. Use `ActionButton` for loading, disabled, icon and navigation behaviour. Keep feature-specific decisions in the owning feature. Repeated UI belongs in a meaningful shared composition; avoid pass-through wrappers that add no behaviour.

Import icons through `@eventorch/icons`. Stable catalogue names support data-driven navigation; semantic exports such as `DeliveryPackageIcon` and `PendingReviewIcon` support purposeful compositions. `@eventorch/icons/glyphs` is the controlled drawing interface used by UI internals. Decorative icons are hidden from assistive technology and icon-only controls have accessible names.

`StateNotice` presents a whole page/panel outcome with an illustration and recovery actions. `EmptyState` handles empty collections and `LoadingPlaceholder` supplies an accessible loading surface. `InlineNotice` remains compact contextual feedback, using a tone-matched illustration by default and an explicit illustration for more specific states. Artwork follows the same light/dark semantic tokens as the rest of Eventorch. The GitLab copyright and permission notice lives with the illustration colour mapping.

Planner BFF sessions, supplier BFF sessions and public token links retain distinct runtime implementations. Do not reuse a cookie or permission assumption across those contexts. Shared documents receive data and actions explicitly; sharing rendering does not share a session or cache.

Read the architecture decision in `docs/architecture/decisions/0001-feature-owned-frontend.md` and the repository's `DESIGN.md` before changing shared ownership.
