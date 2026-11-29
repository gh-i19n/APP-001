# Feature-owned frontend applications

Date: 2026-10-25
Status: Implemented; validation evidence is recorded in the migration log.

Eventorch has three independently deployed browser applications: the planner, the client portal, and the supplier portal. Most planner workflows previously shared one events module, and the client portal imported document rendering directly from the planner. Shared UI mixed primitives, compositions, icons and product navigation.

Applications now own complete feature workflows under `src/features`. Routes and server handlers live under `src/app`; application runtime composition belongs to `src/infrastructure`. Request services, query keys, validation, types and rendering belong to the feature that owns the capability. A feature can consume another capability's deliberate interface without copying its source or state.

Shared code between applications lives in a workspace package. Application source imports from another application are prohibited. `@eventorch/event-documents` owns shared brief and Big Idea rendering. Its editor and chapter-confirmation interfaces accept application-owned controls and actions. It does not import a planner session, query hook or request service.

`@eventorch/api` owns shared backend contracts, response handling and pure capability predicates. These predicates describe UI affordances; server authorization remains authoritative. Planner sessions, supplier sessions and public token links keep their existing, distinct contracts and route handlers.

`@eventorch/ui` separates shadcn primitives from reusable compositions. Compositions own repeated presentation and interaction, including actions, fields, tables, dialogs and state notices. The earlier feature-owned primitive-composition exception is superseded by [ADR-028](../../../docs/adrs/ADR-028-shared-ui-composition-boundary.md): application and workspace package code consumes shared UI compositions and never imports or renders shadcn/Radix primitives directly. Business permissions, endpoints and workflow decisions remain in features. Raw button rendering is consolidated behind `ActionButton`.

`@eventorch/icons` owns Tabler and the typed icon catalogue. Semantic exports support new compositions; stable drawing aliases support existing data-driven navigation. All aliases use one icon family. Brand marks remain explicit assets. No application or UI module imports an icon vendor directly.

Illustrations belong to `@eventorch/ui/illustrations/*`. Selected GitLab artwork retains its source and MIT notice and uses Eventorch's semantic theme variables. Icons remain compact interface glyphs; illustrations support prominent page or panel states. Inline notices retain their compact icon presentation.

The 5C lifecycle remains the product and routing model. Budgets, delivery packages, services, risks and approvals have one canonical implementation. Resource assignments retain package/service scope. Realtime cache invalidation continues to use the same query tuples, whose implementations now live beside their owning capabilities.

The existing venue tool registry remains the extension contract. Tool registration and service composition belong to planner infrastructure. Gantt vendor CSS is imported by the Gantt renderer instead of the common application stylesheet.

This change preserves the established Next.js, Tailwind, React and TypeScript compatibility set. Tabler replaces the two former icon dependencies. It introduces no deployment, database, endpoint or authentication contract migration.
