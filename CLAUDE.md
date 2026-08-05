# Eventorch — Claude Code Session Rules

> These rules are LAW. They override default behavior and apply to every session, every persona (frontend · backend · fullstack).

---

## Authority, Product Goal & Deprecated Material (NON-NEGOTIABLE)

1. **Read this file first.** `CLAUDE.md` is the highest-authority repository
   instruction for every planning, implementation, review, refactor, and
   documentation task.

2. **Canonical product goal.** The only major product strategy is
   `docs/product/event-lifecycle-workspace.md` (the 5C model, ADR-014). All
   implementation must move Eventorch through the event lifecycle defined
   there:

   ```
   Concept → Coordination → Control → Culmination → Closeout
   ```

   The 5 Cs describe where the event is in its lifecycle; business
   capabilities (workstreams, services, vendors, budget, risks, approvals)
   live beneath the stages, each with one home stage and stage-specific
   projections — one domain model, never five disconnected implementations.

3. **Preserve and connect the planning intelligence.** Understanding of the
   Brief, Big Idea, clarification questions, workstreams, services, risks,
   dependencies, readiness, and approvals remain first-class capabilities.
   Refactors must connect them to accountable work and collaboration rather
   than replace them with generic project-management features.

4. **`depricated/` is quarantined and invalid.** Never use, import, copy,
   cite, search for guidance in, or treat anything under `depricated/` as a
   requirement, architecture decision, implementation pattern, test fixture,
   or source of truth. It exists only for explicit human-requested historical
   review. No runtime code, build, test, documentation, or agent memory may
   depend on it.

5. **Quarantine obsolete implementation.** During the product refactor, code,
   snippets, documents, tests, assets, or configuration that are redundant,
   conflicting, unreachable, incomplete, or unrelated to the canonical goal
   must not remain active. Preserve them under `depricated/` with their
   repository-relative path when practical. Do not silently delete them.

6. **Do not quarantine blindly.** Before moving active material, verify that
   no supported runtime, build, migration, or test path depends on it. Applied
   Flyway migrations remain immutable in the active migration history and must
   never be moved.

7. **Resolve conflicts toward the goal.** If code, documentation, memory, or a
   prior decision conflicts with this file or the canonical product goal, stop
   using the conflicting material, record the conflict, and update the active
   source of truth.

---

## Code Comments & Documentation (NON-NEGOTIABLE — LEARNING MODE)

The repository owner is actively learning full-stack engineering from this
codebase. This overrides the general default of writing minimal or no
comments — in this repo, comment for a reader who is learning, not for a
peer who already knows the stack.

1. **Document every function, method, component, and non-trivial block.**
   Every function/method (backend and frontend), every React component, and
   every class/subsystem component must carry a short comment explaining
   what it does. A one-line summary is enough for something simple; a few
   lines are warranted for anything with real logic, a non-obvious
   invariant, or a role in a larger flow (e.g. a layer boundary, a port/
   adapter, a subsystem component per the Backend Architecture rules below).

2. **Explain WHAT and WHY, in plain language first.** Lead with what the
   code does and why it exists in terms a learner can follow, then add
   technical detail (types, edge cases, the specific library/pattern in
   play) as needed. Prefer "this converts the raw brief text into
   structured clarification questions the planner can answer" over jumping
   straight into implementation jargon with no framing.

3. **Connect code to the bigger picture where it matters.** When a piece of
   code plays a specific role in the architecture (e.g. "this is the
   application-service layer that owns the transaction boundary," "this
   component is a subsystem component — stateless, takes pre-loaded
   aggregates, no repository access," "this is the port a new AI provider
   would implement"), say so. The goal is for the comments to teach the
   codebase's own architecture as the owner reads through it, not just
   describe each file in isolation.

4. **This applies to new code and to code you're already touching.** When
   writing new functions/methods/components, comment them as described
   above. When editing an existing function/method/component that has no
   such comment, add one as part of the change rather than leaving it
   silently undocumented — the same standing-permission spirit as the
   Tailwind-violation rule below.

5. **Comment density scales with complexity, not line count.** A trivial
   one-line getter or a simple prop-passthrough component doesn't need
   paragraphs — a single clear line is correct there. Save the longer,
   multi-line explanations for code that actually has something to teach:
   real business logic, a non-obvious tradeoff, a workaround, or a pattern
   worth recognizing elsewhere in the codebase (see the commented
   Dockerfiles and compose.yaml under `server/` and `client/apps/
   eventorch-app/` as a worked example of this density calibration).

6. **Don't let comments go stale.** If you change what a function/
   component does, update its comment in the same change — a wrong comment
   actively misleads a learner more than no comment at all.


### Major request lifecycles are guided modal journeys (NON-NEGOTIABLE)

A **major request lifecycle** is any action that leaves the application,
creates an obligation for someone outside the team, or cannot be silently
undone — sending for client approval, dispatching a governance request,
issuing a vendor RFP, publishing to a portal.

These must never be a bare inline form. They run as a guided modal journey
that carries the planner from intent to a terminal state, and the flow must
be complete: every step either advances, offers the missing prerequisite, or
explains why it stopped. The canonical implementation is
`share-for-review-flow.tsx`.

1. **The trigger names the outcome**, not the mechanism — "Share with client
   for review", never "Add client" or "Submit".
2. **Prerequisites are offered, not enforced by a dead end.** If the action
   needs data that does not exist yet (no client contacts), the step says so
   in plain language and offers the action that creates it. A disabled button
   with no explanation is a defect.
3. **Detours return to their origin.** Creating the missing prerequisite
   re-enters the journey at the step that needed it, with the new record
   already selected. The planner never loses their place.
4. **Confirm before dispatch**, naming exactly who or what is affected.
5. **Terminal success is a modal the user dismisses**, not a toast. A toast is
   correct for incidental outcomes; the end of a lifecycle action must be
   acknowledged, and it is where the next step is explained.
6. **Failure keeps the planner on the failing step** with a toast explaining
   why, so the journey can be retried without rebuilding earlier input.

Model the steps as one explicit state (a `Step` union), never a set of
independent booleans — the flow must only ever be in one valid state.

---

## Component Architecture (NON-NEGOTIABLE)

### Application button standard (LAW)

- All application buttons must use `MainButton` imported from
  `@eventorch/ui/lib/button/index`.
- Never import or render the primitive/root `Button` component or a `<Button>`
  element in application code. `MainButton` is the required button API for all
  supported button configuration and behavior.

1. **All components must be reusable.** Never create a component that is hardcoded or tightly coupled to a single view. Every component must accept props and be generalisable.

2. **All components must be grounded in `@eventorch/ui`.** Before writing any UI component, check `packages/ui/src/components` and `packages/ui/src/lib` for an existing base. All new components must compose from or extend a shadcn/ui primitive from `@eventorch/ui` — unless the user explicitly says otherwise.

3. **Domain-specific composition only in feature modules.** Feature views may own components that wire domain data to `@eventorch/ui` primitives. They may not reinvent base UI from scratch.

4. **Never duplicate markup across call sites — extract a global component
   (LAW).** If a piece of UI is needed in more than one location, it MUST be a
   single component in `packages/ui/src/components` that every site imports.
   Copy-pasting the same class string or JSX block into a second view is a
   violation, even when the copies are identical and even when it is only two
   sites. The moment a pattern needs to exist twice, stop and extract it —
   before writing the second copy, not after.

   This is not a style preference. Duplicated markup means a single visual
   change has to be found and repeated in every copy, and the copies silently
   drift apart (different tones, different padding, different tint alpha)
   until there is no single source of truth left. The owner must be able to
   change one file, not hunt through 5 or 50.

   Applies to primitives too: reaching for a raw `<div>` with tone/spacing
   classes, or re-styling a shadcn primitive inline at each site, is the same
   violation as copy-pasting a component.

5. **Props-based single components, never compound assembly in feature code
   (LAW).** Every reusable UI pattern must be consumed as **one component
   configured by props** — the single-component ("Style A") API, e.g.
   `<EmptyState icon title description actions />`, `<PageHeader eyebrow title
   description actions display />`. Feature/application code must **never**
   assemble a compound / "slots" component from its individual parts inline at
   a call site (a family such as `Empty` + `EmptyHeader` + `EmptyMedia` +
   `EmptyTitle` + `EmptyDescription` + `EmptyContent`, or any other
   `X` + `XHeader` + `XBody` set).

   If the only thing that exists for a pattern is the low-level compound
   primitives, **create the single-component wrapper first** in
   `packages/ui/src/components`, then use it. The wrapper may compose those
   primitives internally — that is exactly how `EmptyState` wraps the `Empty*`
   parts — but the primitives are an implementation detail that feature views
   do not import or touch. When a wrapper does not exist yet, building it is
   part of the current task, not a follow-up.

   Why this is LAW, not taste: the goal is **one file to style and refactor**,
   applied everywhere at once — not the same 10–15 line skeleton copy-pasted
   across dozens of call sites, free to drift apart. A developer changing an
   empty state (or any shared pattern) must edit a single component, never jump
   from file to file re-styling duplicated markup. A props API also makes the
   pattern impossible to misassemble (wrong order, a forgotten part) and
   collapses every call site to a few declarative lines — this is a direct
   productivity and consistency guarantee.

   The rare screen a wrapper genuinely cannot express may drop to the
   primitives, but that is an escape hatch to justify out loud, not a default —
   and the moment a second screen needs the same "exotic" shape, it becomes a
   new wrapper or a new prop on the existing one, never a second inline copy.

6. **Known global components — use these, do not re-implement:**
   - `InlineNotice` (`@eventorch/ui/components/inline-notice`) — the standard
     inline status notice: left accent bar over a tinted background, with
     `tone` of `ok` / `warn` / `risk` / `info` / `neutral`. Use for status
     shown in place within a page or panel (confirmed, changes requested,
     awaiting review, source trail). Never hand-roll
     `border-l-2 border-<tone> bg-<tone>-tint/40 px-4 py-3`.
   - `EmptyState` (`@eventorch/ui/components/empty-state`) — every "nothing
     here yet" state, configured by `icon` / `title` / `description` /
     `actions` props. This is the required API: never hand-roll a centred icon
     + heading + description block, and never assemble the low-level `Empty*`
     primitives (`Empty`, `EmptyHeader`, `EmptyMedia`, …) inline in feature
     code — those are `EmptyState`'s internal base only.
   - `PageHeader` (`@eventorch/ui/components/page-header`) — the standard
     full-page header block, configured by `eyebrow` / `title` / `description`
     / `actions` props. Pass `display` for the Fraunces serif title on
     marquee/brand surfaces (e.g. the events portfolio landing); the default is
     the Inter Tight sans title used on working pages.
   - `Alert` (`@eventorch/ui/components/alert`) — boxed, rounded,
     fully-bordered message (default/destructive only). Not the same thing as
     `InlineNotice`; do not substitute one for the other.
   - `MainButton` (`@eventorch/ui/lib/button/index`) — see the button standard
     above.

7. **Flag violations.** If any existing view breaks rules 1–6, flag it to the
   user before proceeding with unrelated work.

---

## Styling

- Never use raw style values. Route all style values through the established CSS variables / design tokens and token-backed Tailwind utilities.
- When using Tailwind, never use arbitrary direct values in `px`, `rem`, `em`, or other units (for example, `text-[10px]` or `text-[10rem]`). Always use the established token-backed utilities such as `text-xs` or `text-sm`, unless the user explicitly states otherwise.
- If an inspected or edited file violates this Tailwind rule, correct the violation immediately as part of the current work. The user has granted standing permission for these corrections; do not leave or reproduce arbitrary direct values.

### Class name composition — always `cn()` (NON-NEGOTIABLE)

Every `className` on the frontend must be composed with the shared `cn()`
utility from `@eventorch/ui/lib/utils` (`twMerge(clsx(...))`). This is the
single approved way to build a class string.

```ts
import { cn } from '@eventorch/ui/lib/utils'
```

1. **Never build a `className` with a template literal or string
   concatenation.** Any `` className={`...${cond ? 'a' : 'b'}...`} `` is a
   violation, no matter how short. Pass the parts to `cn()` instead and let
   it handle joining, falsy values, and conflict resolution:

   ```tsx
   // WRONG — template literal with embedded ternaries
   className={`absolute top-0 ${!editable ? 'right-10' : 'right-0'} ${
     confirmed ? 'text-ok' : 'text-accent'
   }`}

   // RIGHT — cn() with conditional arguments
   className={cn(
     'absolute top-0',
     editable ? 'right-0' : 'right-10',
     confirmed ? 'text-ok' : 'text-accent',
   )}
   ```

2. **Use `cn()`'s own conditional forms** rather than inlining logic into a
   string: `cn('base', isActive && 'bg-accent', { 'opacity-50': disabled })`.
   A bare falsy argument is dropped, so `&&` needs no `: ''` fallback and no
   stray double spaces are produced.

3. **Why this is mandatory, not stylistic.** `cn()` is `twMerge(clsx(...))`.
   `twMerge` resolves *conflicting* Tailwind utilities by last-wins, so a
   caller's `className` prop can actually override a component's internal
   defaults (`px-4` beating a built-in `px-2`). String concatenation keeps
   both classes in the list and lets CSS source order decide — which is why
   an overriding class silently fails to apply. Any component that accepts a
   `className` prop and merges it by interpolation is carrying this bug.

4. **Components that take a `className` prop must merge it through `cn()`**,
   with the incoming prop passed last so callers can override:
   `cn('base classes here', className)`.

5. **Correct violations in any file you touch.** If a file you inspect or
   edit builds a `className` by interpolation, convert it to `cn()` as part
   of the current work before leaving that file — the same standing
   permission as the arbitrary-value rule above. Do not leave or reproduce
   template-literal class names.

---

## Frontend Stack

- Service calls go through `HttpAdapter`-backed service wrappers — never raw `fetch` in pages/components.
- Do not add frontend packages without explicit user approval. Prefer existing abstractions from `@eventorch/ui`.
- Separate components into their own files unless the component is under 20 lines and non-reusable.
- **Use the Chrome DevTools browser tool to verify every frontend view or component change.** After implementing a UI change, navigate to the relevant page, take a snapshot, and confirm the rendered output matches the intent before handing off.

---

## Backend Architecture (NON-NEGOTIABLE)

### Tech constraints
- Spring Boot 4 / Java. Jackson 3 (`tools.jackson.databind.json.JsonMapper`). Never use `com.fasterxml.jackson.databind.ObjectMapper`.
- `@TransactionalEventListener` methods require `@Transactional(propagation = REQUIRES_NEW)`.
- Never edit an applied Flyway migration — add a new versioned migration instead.

### Layer ownership

The backend follows a Hexagonal/DDD structure. Every layer has a strict contract. Crossing these boundaries is treated as a bug, not a style issue.

```
interfaces/       HTTP only. Parse → delegate to one application service → map to DTO.
application/      Business logic, orchestration, transaction boundaries. No infra imports.
domain/           Pure Java. No Spring annotations except @Entity / @MappedSuperclass / @Embeddable.
infrastructure/   JPA repos, external API clients. Never imported from domain/.
```

### Controllers (`interfaces/`)

- **One responsibility per handler**: parse the HTTP request → call exactly one application service method → return a mapped response DTO. Nothing else.
- **Forbidden in controllers**: repository injection, domain mutation, conditional business logic, loops over domain objects, any operation that could move to an application service.
- A handler method exceeding **15 lines** is a hard flag — extract to an application service immediately.
- A controller file exceeding **300 lines** is a hard flag — it owns multiple concerns and must be split or delegated.
- DTOs live in `interfaces/dto/`. Never expose domain entities as response bodies.
- Permission annotations (`@PreAuthorize`) belong on controllers, not services. Use `@eventPerms.canByEventIdOrSlug` — the `canByEventId` method does not exist.

### Application services (`application/`)

- Own all business logic, `@Transactional` boundaries, and domain event publishing.
- **Forbidden**: direct imports from any `infrastructure/` package. Depend on port interfaces (`application/port/`) instead of JPA repositories directly, unless the service is a thin façade that only fetches and delegates.
- Name after the use case: `ApplyEventChangesService`, `PreviewEventImpactService`, `GeneratePlanService`.
- When a use case touches multiple aggregates, the application service owns the full orchestration — controllers must not re-assemble partial results across multiple service calls.

### Subsystems and tooling components

Any class whose role is to compute, analyse, validate, generate, evaluate, or normalise — regardless of which package it lives in — is a **subsystem component**. This includes anything whose name ends in *Analyzer*, *Calculator*, *Evaluator*, *Validator*, *Generator*, *Normalizer*, *Registry*, *Handler*, *Resolver*, *Scorer*, or *Engine*. All subsystem components share the same contract:

- Must be stateless `@Component`s that accept pre-loaded domain aggregates as method arguments.
- **Forbidden**: repository injection in any subsystem component. Callers (application services) fetch data and pass it in; subsystem components only compute.
- Must never call other subsystems through a side-channel — compose them inside a dedicated application service.
- Any preview, projection, estimation, or approximation **must** delegate to the canonical subsystem that owns that calculation. Writing a parallel ad-hoc formula that can diverge from the authoritative implementation is forbidden regardless of which subsystem is involved — not just ProgressCalculator and PlanReadinessEvaluator, but all canonical engines.

`application/extraction/` is the canonical home for these components. Classes that orchestrate (fetch, compute, persist) belong in `application/` directly, not in `extraction/`.

### Ports & adapters

- AI-backed engines and external service clients require a port interface in `application/port/` and at least one implementation in `infrastructure/`.
- Canonical reference: `modules/event/intake/` — `CorporateEventAIPort` → `AnthropicCorporateEventGateway`, `OpenAICorporateEventGateway`, `DeepSeekCorporateEventGateway`, `NoopCorporateEventGateway`.
- Apply the same pattern when adding AI or ML-backed planning engines.

### Domain (`domain/`)

- No Spring annotations except `@Entity`, `@MappedSuperclass`, `@Embeddable`.
- No imports from `application/`, `infrastructure/`, or `interfaces/`.

---

## Memory & State

- Always consult `.ai/memory/patterns.md`, `.ai/memory/decisions.md`, `.ai/memory/known-issues.md` before starting work.
- Update `.ai/state/` after every meaningful work chunk.
- Memory and state files must not reference `depricated/` as implementation
  guidance. Supersede stale decisions instead of carrying conflicting strategy
  forward.
- Do not trust a claim in `.ai/memory/known-issues.md`, `recommendations.md`,
  or `skill-gaps.md` at face value — verify against the current code/tests
  before acting on it or repeating it. These logs go stale; the code and test
  output are the source of truth.

---

## Development Workflow (NON-NEGOTIABLE)

This is the required sequence for every piece of work, regardless of which
LLM or agent is driving. Full detail and worked examples live in
[`docs/engineering/git-workflow.md`](docs/engineering/git-workflow.md) and
[`docs/engineering/development/contribution-guide.md`](docs/engineering/development/contribution-guide.md)
— this section is the binding summary; those documents may not be skipped
when more detail is needed.

1. **Orient before touching code.** Read `.ai/memory/patterns.md`,
   `.ai/memory/decisions.md`, `.ai/memory/known-issues.md` — verify anything
   cited there against the actual code first, don't repeat stale claims.
   Confirm which of the 5 Cs (Concept → Coordination → Control → Culmination
   → Closeout) the work belongs to. Never treat `depricated/` as guidance.

2. **Branch.** Name it `type/capability-description`
   (`feature/`, `fix/`, `refactor/`, `docs/`, `chore/`) — describe the
   capability delivered, not the file touched. A branch name must survive
   being read six months later with no other context.

3. **Implement inside the layer/component boundaries** defined elsewhere in
   this file (backend layering, subsystem-component rules, `@eventorch/ui`
   grounding, no raw `fetch`, no arbitrary Tailwind values). Flag any
   pre-existing violation encountered before continuing unrelated work —
   don't silently fix-and-move-on, and don't silently leave it either.

4. **Do not write new tests immediately after implementation.** Implement
   the change first. Instead of writing the tests that change would need,
   log each one in `.ai/state/awaiting-tests.md` — file/component, the
   behavior it should cover, and why it matters — and leave it unwritten.
   Wait for the repository owner to manually confirm the implementation
   works, then wait for them to review `.ai/state/awaiting-tests.md` and
   explicitly tell you which entries to write before authoring any test
   code. This is a deliberate change from writing tests alongside
   implementation: it lets the owner track and choose tests deliberately
   instead of paying to generate tests that may be redundant or thrown
   away. It applies only to net-new tests — never skip, weaken, or delete
   an existing test that already covers code you touched, and existing
   tests must still pass (see step 5).

5. **Verify locally before every commit — no exceptions:**
   - Backend: `./gradlew check`
   - Frontend: `pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build`
   - CI (`.github/workflows/ci.yml`) runs the same checks on push/PR to
     `main`; local verification must catch failures first. A red CI run
     should be the exception, not routine.
   - This runs the *existing* test suite, which must stay green. It does
     not require adding new tests for new behavior — those follow step 4.

6. **Commit in logical, reviewable units.** One logical change per commit.
   Format: `type(scope): imperative summary`, blank line, body explaining
   *why* (the diff already shows *what*). Split multi-part work into the
   sequence of commits a reviewer could approve independently — see
   `git-workflow.md`'s worked example. Never bundle unrelated changes into
   one commit, and never commit files you didn't intentionally change as
   part of the current task (check `git status`/`git diff` before staging).

7. **Never push or open a PR without asking first, every time.** `git push`
   and `gh pr create` (or any equivalent) require an explicit go-ahead from
   the repository owner in that specific turn — a prior approval, an
   unrelated "continue," or having done it earlier in the session does not
   carry forward. Ask, wait, then act.

8. **The repository owner is the sole author.** They are not a collaborator
   being credited alongside an assistant — commits and PRs must show only
   them. Never add `Co-Authored-By` trailers, "Generated with Claude Code"
   footers, or any other assistant byline to commit messages or PR
   descriptions in this repository.

9. **Open the PR with this structure**: Problem → Context → Solution →
   Technical approach → Testing → Screenshots → Future improvements.
   Explicitly state what's out of scope.

10. **Update state after each meaningful chunk.** `.ai/state/current-feature.md`
   and `.ai/state/last-output.md` must reflect reality so the next session
   (human or agent) doesn't have to re-derive context. If a decision
   supersedes something in `.ai/memory/decisions.md`, record the
   supersession — don't leave both as live, conflicting guidance.

11. **Keep `docs/engineering/` honest.** It is committed, linkable
   documentation, not a one-time audit snapshot. Treat a stale claim in it
   (e.g. describing a since-fixed issue as still open) the same as a failing
   test — correct it when encountered.
