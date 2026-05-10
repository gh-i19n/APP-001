# eventorch

A production-grade Turborepo starter template for building modern TypeScript applications. Ships with a shared shadcn/ui design system, layered ESLint/TypeScript configs, CI/CD with incremental builds, and strict git hooks — ready to rename and build on.

## Quick Start

```bash
# Clone the template
git clone <repo-url> my-project
cd my-project

# Run the rename script to set your project name and workspace scope
pnpm rename

# Install dependencies and start developing
pnpm install
pnpm dev
```

The rename script will ask for:
- **App name** (kebab-case, e.g. `my-saas`)
- **Workspace scope** (npm org, e.g. `@my-org`)
- **Display name** (human-readable, e.g. `My SaaS`)
- **Dev port** (default: 3000)

## Directory Structure

```
eventorch/
├── apps/
│   └── eventorch/          # Minimal Next.js starter (rename or replace)
├── packages/
│   ├── eslint-config/        # Shared ESLint configs (base, next, react-internal)
│   ├── typescript-config/    # Shared TypeScript configs (base, nextjs, react-library)
│   ├── ui/                   # shadcn/ui design system — 49 primitives, 5 theme variants
│   └── test-utils/           # Shared Vitest setup, fixtures, and mocks
├── .github/workflows/        # CI/CD — build, lint, test, typecheck (incremental)
├── .husky/                   # Git hooks — commitlint, lint-staged, pre-push checks
├── .changeset/               # Changesets for versioning and changelogs
├── .ai/                      # Architectural documentation templates (ADRs, patterns, etc.)
├── scripts/
│   └── rename.ts             # Interactive project rename/setup script
├── turbo.json                # Turborepo pipeline configuration
├── pnpm-workspace.yaml       # pnpm workspace definition
└── pnpm-lock.yaml            # Lockfile (pnpm 10.4+)
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start all apps in development mode (Turbopack) |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Lint all apps and packages |
| `pnpm typecheck` | Type-check all apps and packages |
| `pnpm test` | Run all tests |
| `pnpm test:watch` | Run tests in watch mode |
| `pnpm test:coverage` | Run tests with coverage report |
| `pnpm format` | Format all files with Prettier |
| `pnpm rename` | Interactive rename script for new projects |
| `pnpm changeset` | Create a new changeset |
| `pnpm changeset:version` | Version packages based on changesets |
| `pnpm clean` | Clean all build outputs and node_modules |

## Adding a New App

```bash
cp -r apps/eventorch apps/my-new-app
# Update package.json name to "my-new-app"
# Update next.config.ts and tsconfig.json as needed
pnpm install
```

## Adding a New Package

```bash
cp -r packages/ui packages/my-package     # Use ui as a template, or
cp -r packages/test-utils packages/my-pkg # Use test-utils as a template
# Update package.json name to "@eventorch/my-package"
# Configure exports and dependencies
pnpm install
```

Add the new package to `.changeset/config.json` ignore list if it's an internal config package.

## shadcn/ui Design System

The `@eventorch/ui` package includes 49 shadcn/ui primitives and 5 theme variants (default, blue, green, amber, mono). To use a component in your app:

```tsx
import { Button } from '@eventorch/ui/components/button';
import { Card, CardHeader, CardTitle } from '@eventorch/ui/components/card';
```

### Themes

Theme switching is configured out of the box via `next-themes`. The `ActiveThemeProvider` in `@eventorch/ui/context/active-theme` provides theme variant switching (default/blue/green/amber/mono) with CSS class-based application and anti-flash support.

## Git Workflow

### Commit Conventions

This project enforces [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add user authentication
fix: resolve pagination offset bug
chore: update dependencies
docs: add API documentation
```

Valid types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

### Git Hooks

- **pre-commit**: Lint-staged runs ESLint + Prettier on changed files (scoped per package)
- **commit-msg**: Enforces conventional commit format
- **pre-push**: Runs typecheck + build on changed packages only

## CI/CD

GitHub Actions run on every PR to `main`:

| Workflow | What it checks |
|----------|---------------|
| **Lint** | ESLint across changed packages |
| **Typecheck** | TypeScript strict mode across changed packages |
| **Test** | Vitest tests across changed packages |
| **Build** | Full build of changed packages and dependents |

All workflows use Turborepo's `--filter=[BASE...HEAD]` for incremental execution — only changed packages and their dependents are checked.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Package manager | pnpm 10.4+ |
| Build system | Turborepo 2.x |
| Frontend framework | Next.js 16 (App Router) |
| UI primitives | shadcn/ui (Radix) + Tailwind CSS 4 |
| Language | TypeScript 5.7+ (strict) |
| Testing | Vitest + Testing Library |
| Linting | ESLint 9 (flat config) |
| Formatting | Prettier |
| Versioning | Changesets |
| Git hooks | Husky + lint-staged + commitlint |

## Optional Patterns

The following patterns were part of the original codebase and can be adopted as needed:

- **PWA** — Service worker via `@serwist/turbopack` for offline support
- **API mocking** — `msw` (Mock Service Worker) for client-side API mocking in development
- **URL state** — `nuqs` for persisting filters, modals, and pagination in URL search params
- **HTTP adapter** — Centralized API client with token management and error normalization
- **RBAC middleware** — Route protection with public/authenticated/owner/permission-based access levels

## License

MIT
