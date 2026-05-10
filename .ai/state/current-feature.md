# Current Feature Context

**Feature Name**: Organization Authentication (Register + Login)
**Status**: Complete
**Started**: 2026-05-09

## Feature Goal
User can register a new organization (creating org + admin user) and login with email/password to receive JWT tokens.

## Acceptance Criteria
- [x] AC-001: POST /authentication/register creates org + user, returns 201 with JWT tokens
- [x] AC-002: Duplicate email registration returns 409 Conflict
- [x] AC-003: Invalid registration (short password) returns 400 Bad Request
- [x] AC-004: POST /authentication/login with valid credentials returns 200 with JWT tokens
- [x] AC-005: Wrong password returns 401 Unauthorized
- [x] AC-006: Non-existent email returns 401 Unauthorized

## Architecture Decisions
- Registration is an Organization bounded context operation (not a separate auth module)
- DDD layered architecture: domain/ application/ infrastructure/ interfaces/
- Schema managed via `hibernate.default_schema` in config, not hardcoded in @Table
- Shared `ApiResponse<T>` envelope for all API responses
- `RegistrationResponse.from()` factory method shared by both register and login services
- Aggregates reference each other by ID only (Organization extends BaseEntity, User has organizationId UUID)

## Files Created/Modified
- `modules/organization/domain/Organization.java` — extends BaseEntity
- `modules/organization/domain/User.java` — extends BaseEntity, has organizationId UUID
- `modules/organization/application/OrganizationRegistrationService.java`
- `modules/organization/application/OrganizationAuthenticationService.java`
- `modules/organization/application/DuplicateEmailException.java`
- `modules/organization/infrastructure/OrganizationRepository.java`
- `modules/organization/infrastructure/UserRepository.java`
- `modules/organization/interfaces/OrganizationRegistrationController.java`
- `modules/organization/interfaces/dto/RegisterOrganizationRequest.java`
- `modules/organization/interfaces/dto/LoginRequest.java`
- `modules/organization/interfaces/dto/RegistrationResponse.java`
- `shared/config/ApiResponse.java`
- `shared/error/GlobalExceptionHandler.java` — handles DuplicateEmailException (409), BadCredentialsException (401), validation errors (400)
- Test: `OrganizationRegistrationControllerIntegrationTest.java` — 6 tests, all green
- Fix: frontend auth/dashboard API calls now use `HttpAdapter` service wrappers and route to `/events`
- Fix: refresh tokens are now hashed, persisted, rotated on refresh, and revocable on logout
- Fix: organization slug generation handles duplicate organization names
- Fix: test profile disables unrelated OTLP/Modulith infrastructure for clean auth tests
- Fix: blackbox fullstack context now targets Java Spring Boot + React/Next.js only

## Next Feature: UI/UX Design for Event Orchestrator Platform
MVP UI/UX planning started 2026-05-09T21:57:24+01:00.

Design direction: start with a small Event Planning Cockpit for corporate event planners before expanding into full event-management breadth. First increment covers event list/create, event cockpit, task list/detail, dependency-lite flow, graph preview, and activity feed.

Primary artifact:
- `_sdlc/05-design/mvp-ui-ux-plan.md`

## Active Work Chunk: Relume-Inspired Frontend Design System
**Started**: 2026-05-10T10:09:40+01:00
**Scope**: Analyze Relume's public website visual system and adapt a similar, original design-token system for `client/eventorch/packages/ui/src/styles`.
**Status**: Complete
**Completed**: 2026-05-10T10:28:44+01:00

## Active Work Chunk: Lightweight Design Token Refactor
**Started**: 2026-05-10T10:34:08+01:00
**Scope**: Strip unnecessary design variables from `client/eventorch/packages/ui/src/styles/variables.css` while preserving existing UI utility compatibility.
**Status**: Complete
**Completed**: 2026-05-10T10:37:38+01:00

## Active Work Chunk: Draw.io Diagram Refactor
**Started**: 2026-05-10T10:46:45+01:00
**Scope**: Refactor existing draw.io wireframes and diagrams into clean, readable, professional category-level diagram files instead of one file per individual diagram.
**Status**: Complete
**Completed**: 2026-05-10T10:53:46+01:00

## Active Work Chunk: Frontend Alias Build Fix
**Started**: 2026-05-10T11:49:41+01:00
**Scope**: Fix Next.js/Turbopack module resolution failure for `@/eventorch/components/button` and ensure the `@/*` alias resolves consistently.
**Status**: Complete
**Completed**: 2026-05-10T12:28:26+01:00
**Outcome**: Fixed stale UI package import in `packages/ui/src/components/core/ThemeToggle/theme-toggle.tsx` from `../../../button` to `../../button`, restoring UI package typecheck.

## Active Work Chunk: Theme Switcher
**Started**: 2026-05-10T12:15:48+01:00
**Scope**: Implement a frontend theme switcher using the existing Next.js `next-themes` setup and token-backed UI primitives. No raw UI style values are allowed; component styling must use variables/tokens through established utilities.
**Status**: Complete
**Completed**: 2026-05-10T12:28:26+01:00
**Outcome**: Added a shadcn-style `next-themes` mode toggle using existing `Button` and `DropdownMenu` primitives, configured the App Router root with `suppressHydrationWarning`, and placed the switcher in the dashboard header.

## Acceptance Criteria
- [x] AC-001: Users can switch light/dark/system appearance from the UI.
- [x] AC-002: Theme preference persists via `next-themes` storage.
- [x] AC-003: App Router layout uses `suppressHydrationWarning` for `next-themes`.
- [x] AC-004: Theme switcher is keyboard-accessible and uses existing shadcn/Radix UI primitives.
- [x] AC-005: Frontend lint and typecheck pass for the affected workspace.
- [ ] AC-006: Production build verified outside sandbox. Sandbox build is blocked by Turbopack local helper port binding restrictions.

## Active Work Chunk: Login Screen Shadcn Block Refactor
**Started**: 2026-05-10T13:18:41+01:00
**Scope**: Refactor the login page into a shadcn-style login block using local UI primitives and token-backed utilities only, while preserving the existing authentication service/store behavior.
**Status**: Complete
**Completed**: 2026-05-10T13:53:17+01:00
**Outcome**: Replaced the hand-rolled login screen with a shadcn-style split login block using local `Card`, `Input`, `Label`, `Button`, `Alert`, and `ThemeSwitcher` primitives. Removed direct app dependency on `lucide-react` and preserved the existing `authenticationService.login` + session redirect flow.

## Acceptance Criteria
- [x] AC-001: Login page uses local shadcn-style UI primitives instead of raw inputs/buttons.
- [x] AC-002: All visible styling uses token-backed utilities and existing variables.
- [x] AC-003: Existing login flow still authenticates, stores session, and redirects to `/events`.
- [x] AC-004: Error and loading states are accessible and clear.
- [x] AC-005: Frontend lint and typecheck pass for affected workspaces.
- [x] AC-006: Browser smoke check loads `/login` on the existing local dev server.
- [ ] AC-007: Production build verified outside sandbox. Sandbox build is still subject to the known Turbopack local port restriction.

## Active Work Chunk: Frontend Auth System Refactor
**Started**: 2026-05-10T14:08:37+01:00
**Scope**: Refactor the updated frontend authentication system to the current project standard, install needed frontend dependencies, and complete repo configuration around auth forms/services/state while preserving backend contracts.
**Status**: Complete
**Completed**: 2026-05-10T15:30:00+01:00

## Acceptance Criteria
- [x] AC-001: Auth routes use feature-sliced modules instead of embedding auth business logic in App Router pages.
- [x] AC-002: Login and registration forms use React Hook Form + Zod validation.
- [x] AC-003: Auth API calls remain behind service wrappers using `HttpAdapter`.
- [x] AC-004: Session persistence, logout, refresh handling, and protected-route behavior are type-safe and predictable.
- [x] AC-005: Required dependencies are installed in the correct workspace package and lockfile is updated.
- [x] AC-006: Styling remains token-backed with no raw style values in new auth UI.
- [x] AC-007: Lint, typecheck, tests, and feasible build verification pass or blockers are recorded.

## Active Work Chunk: Utility Component Cleanup
**Started**: 2026-05-10T16:45:00+01:00
**Scope**: Identify and remove unused/dead utility components from `packages/ui/src/lib/`, enforce token-backed styling patterns, ensure barrel exports. Formfield files in `lib/inputs/` excluded per explicit user instruction.
**Status**: Complete
**Completed**: 2026-05-10T17:00:00+01:00
**Outcome**: Deleted 19 dead utility files (17 unused components + 1 duplicate hook + 1 empty file). Zero broken imports resulted. Lint passes clean. Typecheck errors are all pre-existing in `lib/inputs/` (formfield files, out of scope).
