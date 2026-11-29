# Frontend Engineering Rules

> Rules for the frontend / UI layer. These can be copied into any application
> that uses a component-based UI with a design system. Replace the placeholder
> package names (e.g. the UI package) with your own.

## Guided modal journeys for major request lifecycles

A **major request lifecycle** is any action that leaves the application,
creates an obligation for someone outside the team, or cannot be silently
undone — sending for approval, dispatching a governance request, issuing a
vendor RFP, publishing to a portal.

These must never be a bare inline form. They run as a guided modal journey
that carries the user from intent to a terminal state, and the flow must be
complete: every step either advances, offers the missing prerequisite, or
explains why it stopped.

1. **The trigger names the outcome**, not the mechanism — "Share with client
   for review", never "Add client" or "Submit".
2. **Prerequisites are offered, not enforced by a dead end.** If the action
   needs data that does not exist yet, the step says so in plain language and
   offers the action that creates it. A disabled button with no explanation
   is a defect.
3. **Detours return to their origin.** Creating the missing prerequisite
   re-enters the journey at the step that needed it, with the new record
   already selected. The user never loses their place.
4. **Confirm before dispatch**, naming exactly who or what is affected.
5. **Terminal success is a modal the user dismisses**, not a toast. A toast
   is correct for incidental outcomes; the end of a lifecycle action must be
   acknowledged, and it is where the next step is explained.
6. **Failure keeps the user on the failing step** with a toast explaining why,
   so the journey can be retried without rebuilding earlier input.

Model the steps as one explicit state (a `Step` union), never a set of
independent booleans — the flow must only ever be in one valid state.

## Component architecture

### Application button standard (LAW)

- All application buttons must use the design system's `MainButton`
  component, imported from the UI package's button entry point (e.g.
  `@ui/lib/button/index`).
- Never import or render the primitive/root `Button` component or a
  `<Button>` element in application code. The `MainButton` is the required
  button API for all supported button configuration and behavior.

1. **All components must be reusable.** Never create a component that is
   hardcoded or tightly coupled to a single view. Every component must accept
   props and be generalisable.

2. **All reusable UI must be grounded in the shared UI package.** Before
   writing any UI component, check the UI package's `components` and `lib`
   directories for an existing composition. Applications and workspace
   packages must never import or render shadcn/Radix primitives directly.
   Only meaningful reusable compositions in `client/packages/ui/src/components/`
   may consume the private primitives in `client/packages/ui/src/primitives/`.
   Do not evade this boundary through aliases, re-exports, or pass-through
   wrappers. If no suitable composition exists, add a product-neutral shared
   composition and migrate every consumer.

3. **Workflow decisions stay in feature modules.** Features own domain data,
   permissions, endpoints and workflow decisions. They pass those decisions
   and data into shared UI compositions rather than wiring shadcn primitives
   together at feature call sites.

4. **Never duplicate markup across call sites — extract a global component
   (LAW).** If a piece of UI is needed in more than one location, it MUST be
   a single component in the UI package's `components` directory that every
   site imports. Copy-pasting the same class string or JSX block into a
   second view is a violation, even when the copies are identical and even
   when it is only two sites. The moment a pattern needs to exist twice, stop
   and extract it — before writing the second copy, not after.

   This is not a style preference. Duplicated markup means a single visual
   change has to be found and repeated in every copy, and the copies silently
   drift apart until there is no single source of truth left. Applies to
   primitives too: reaching for a raw element with tone/spacing classes, or
   re-styling a primitive inline at each site, is the same violation as
   copy-pasting a component.

5. **Props-based single components, never compound assembly in feature code
   (LAW).** Every reusable UI pattern must be consumed as **one component
   configured by props** — the single-component API, e.g.
   `<EmptyState icon title description actions />`,
   `<PageHeader eyebrow title description actions display />`.
   Feature/application code must **never** assemble a compound / "slots"
   component from its individual parts inline at a call site (a family such
   as `Empty` + `EmptyHeader` + `EmptyMedia` + `EmptyTitle` +
   `EmptyDescription` + `EmptyContent`, or any other `X` + `XHeader` +
   `XBody` set).

   If the only thing that exists for a pattern is the low-level compound
   primitives, **create the single-component wrapper first** in the UI
   package's `components` directory, then use it. The wrapper may compose
   those primitives internally, but the primitives are an implementation
   detail that feature views do not import or touch. When a wrapper does not
   exist yet, building it is part of the current task, not a follow-up.

   Why this is LAW, not taste: the goal is **one file to style and refactor**,
   applied everywhere at once — not the same skeleton copy-pasted across
   dozens of call sites, free to drift apart. A props API also makes the
   pattern impossible to misassemble and collapses every call site to a few
   declarative lines.

   There is no application-level primitive escape hatch. If a required
   interaction cannot be expressed by the existing shared API, extend or add
   a meaningful shared composition before using it in a feature.

6. **Known global components — use these, do not re-implement.** Standard
   components such as an inline notice (left accent bar over a tinted
   background, with a `tone` variant), an empty state (icon / title /
   description / actions), a page header (eyebrow / title / description /
   actions), and an alert are the required APIs. Never hand-roll their markup
   or assemble their low-level primitives inline in feature code.

7. **Flag violations.** If any existing view breaks rules 1–6, flag it to the
   user before proceeding with unrelated work.

## Styling

- Never use raw style values. Route all style values through the established
  CSS variables / design tokens and token-backed utilities.
- When using Tailwind, never use arbitrary direct values in `px`, `rem`, `em`,
  or other units (for example, `text-[10px]` or `text-[10rem]`). Always use
  the established token-backed utilities such as `text-xs` or `text-sm`,
  unless the user explicitly states otherwise.
- If an inspected or edited file violates this rule, correct the violation
  immediately as part of the current work.

### Class name composition — always `cn()`

Every `className` on the frontend must be composed with the shared `cn()`
utility from the UI package's utils (`twMerge(clsx(...))`). This is the
single approved way to build a class string.

1. **Never build a `className` with a template literal or string
   concatenation.** Any ``className={`...${cond ? 'a' : 'b'}...`}`` is a
   violation, no matter how short. Pass the parts to `cn()` instead and let
   it handle joining, falsy values, and conflict resolution.

2. **Use `cn()`'s own conditional forms** rather than inlining logic into a
   string: `cn('base', isActive && 'bg-accent', { 'opacity-50': disabled })`.
   A bare falsy argument is dropped, so `&&` needs no `: ''` fallback.

3. **Why this is mandatory, not stylistic.** `cn()` is `twMerge(clsx(...))`.
   `twMerge` resolves _conflicting_ Tailwind utilities by last-wins, so a
   caller's `className` prop can actually override a component's internal
   defaults. String concatenation keeps both classes in the list and lets CSS
   source order decide — which is why an overriding class silently fails to
   apply.

4. **Components that take a `className` prop must merge it through `cn()`**,
   with the incoming prop passed last so callers can override.

5. **Correct violations in any file you touch.** If a file you inspect or
   edit builds a `className` by interpolation, convert it to `cn()` as part
   of the current work before leaving that file.

## Frontend stack

- Service calls go through `HttpAdapter`-backed service wrappers — never raw
  `fetch` in pages/components.
- Do not add frontend packages without explicit user approval. Prefer
  existing abstractions from the shared UI package.
- Separate components into their own files unless the component is under 20
  lines and non-reusable.
- **Verify every frontend view or component change in the browser.** After
  implementing a UI change, navigate to the relevant page, take a snapshot,
  and confirm the rendered output matches the intent before handing off.
