# ADR-028: Shared UI composition boundary

## Status

Accepted on 28 October 2026. This decision supersedes the primitive-composition allowance in ADR-001.

## Context

The planner and portal applications imported shadcn/Radix primitives directly. That let repeated interface patterns drift in their structure, accessibility, interaction, and visual states. A modal-only restriction did not address fields, tables, menus, notices, and other repeated UI.

## Decision

- Any source outside `client/packages/ui/src/components/` must not import or render `@eventorch/ui/primitives/*`, `@radix-ui/*`, or `radix-ui`, or reach the UI package's `src/primitives/` files through a relative path.
- UI primitives are implementation details used only inside reusable components in `client/packages/ui/src/components/`.
- Applications and other workspace packages consume meaningful, product-neutral compositions through `@eventorch/ui/components/*`. A composition owns the repeated structure, accessibility, interaction, and visual states; the feature supplies domain data and workflow decisions.
- Do not bypass the boundary through aliases, primitive re-exports, or pass-through wrappers. Add a reusable composition when the existing library does not fit, and migrate every application consumer.
- ESLint enforces this rule for every workspace consumer outside the shared UI package.
- Previously feature-owned primitive compositions remain historical context only; this ADR supersedes that exception.

## Consequences

The shared UI package becomes the sole home for shadcn/Radix rendering. Applications and workspace packages gain consistent behavior and accessibility through reusable compositions. Changes that introduce new recurring interface patterns also update the shared UI package and its consumers.

Business permissions, workflow decisions, endpoint calls, and domain-specific state remain owned by the feature that uses the composition.
