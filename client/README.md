# Eventorch frontend

This pnpm/Turborepo workspace contains the Eventorch planner, client portal and supplier portal. Read `docs/code-organization.md` for application/feature ownership and shared package responsibilities.

Use the package manager pinned in `package.json` and the supported Node version declared there.

```sh
pnpm install --frozen-lockfile
pnpm --filter @eventorch/planner dev
pnpm --filter @eventorch/portal dev
pnpm --filter @eventorch/vendor dev
```

The apps use ports 3003, 3004 and 3008 respectively. `pnpm dev` runs all app development tasks. Each app retains its own environment configuration and authentication contract. Copy only safe variable names from an app's `.env.example`; never commit local environment values.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check-format
pnpm check
```

`pnpm check` runs lint, type checking, existing tests and production builds. A passing command only establishes the checks it actually executes. The existing `test:e2e` script reports that no end-to-end suite is configured; it is not browser evidence. New/changed packages must declare their own relevant check scripts so Turbo includes them.

All applications use `src/app` for routes and `src/features` for owned workflows. Runtime providers, session adapters, HTTP transport and realtime setup live under `src/infrastructure`. Applications import shared code through declared workspace package exports, never through another application's source.

The UI package separates shadcn/Radix primitives from reusable compositions. No application or other workspace package may import or render primitives directly; they are private implementation details of meaningful compositions in `@eventorch/ui/components/*`. Do not evade this boundary with aliases, re-exports, or pass-through wrappers. Add a product-neutral shared composition when none fits, then migrate every consumer. ESLint enforces the boundary. Icons come from `@eventorch/icons`; selected illustrations come from `@eventorch/ui/illustrations/*`. Eventorch's semantic tokens, Geist typography and light/dark behaviour remain authoritative in the repository's `DESIGN.md`.

## Local illustration catalogue

The full GitLab SVGs library (`@gitlab/svgs` 3.169.0, MIT) is available locally in `.illustration-library/gitlab-svgs/`. Open `gallery.html` in that folder to browse 123 illustration previews in their original colours. The library also includes the upstream icon assets, metadata and licence.

This mirrors HealthAlyst's local catalogue setup: the raw download is excluded through the repository's `.git/info/exclude` and is outside the pnpm workspace packages. It is also excluded from Docker build contexts. It is not an installed application dependency.

Adapt selected artwork into `packages/ui/src/illustrations/`, retain its source attribution and MIT notice, and use Eventorch's semantic theme colours. Applications consume those components through `@eventorch/ui/illustrations/<name>`.
