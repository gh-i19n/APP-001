# Eventorch — Claude Code Session Rules

> These rules are LAW. They override default behavior and apply to every session, every persona (frontend · backend · fullstack).

---

## Component Architecture (NON-NEGOTIABLE)

1. **All components must be reusable.** Never create a component that is hardcoded or tightly coupled to a single view. Every component must accept props and be generalisable.

2. **All components must be grounded in `@eventorch/ui`.** Before writing any UI component, check `packages/ui/src/components` and `packages/ui/src/lib` for an existing base. All new components must compose from or extend a shadcn/ui primitive from `@eventorch/ui` — unless the user explicitly says otherwise.

3. **Domain-specific composition only in feature modules.** Feature views may own components that wire domain data to `@eventorch/ui` primitives. They may not reinvent base UI from scratch.

4. **Flag violations.** If any existing view breaks rules 1–3, flag it to the user before proceeding with unrelated work.

---

## Styling

- Never use raw style values. Route all style values through the established CSS variables / design tokens and token-backed Tailwind utilities.
- When using Tailwind, never use arbitrary direct values in `px`, `rem`, `em`, or other units (for example, `text-[10px]` or `text-[10rem]`). Always use the established token-backed utilities such as `text-xs` or `text-sm`, unless the user explicitly states otherwise.
- If an inspected or edited file violates this Tailwind rule, correct the violation immediately as part of the current work. The user has granted standing permission for these corrections; do not leave or reproduce arbitrary direct values.

---

## Frontend Stack

- Service calls go through `HttpAdapter`-backed service wrappers — never raw `fetch` in pages/components.
- Do not add frontend packages without explicit user approval. Prefer existing abstractions from `@eventorch/ui`.
- Separate components into their own files unless the component is under 20 lines and non-reusable.
- **Use the Chrome DevTools browser tool to verify every frontend view or component change.** After implementing a UI change, navigate to the relevant page, take a snapshot, and confirm the rendered output matches the intent before handing off.

---

## Backend Stack

- Spring Boot 4 / Java. Jackson 3 (`tools.jackson.databind.json.JsonMapper`). Never use `com.fasterxml.jackson.databind.ObjectMapper`.
- `@TransactionalEventListener` methods require `@Transactional(propagation = REQUIRES_NEW)`.
- Never edit an applied Flyway migration — add a new versioned migration instead.

---

## Memory & State

- Always consult `.ai/memory/patterns.md`, `.ai/memory/decisions.md`, `.ai/memory/known-issues.md` before starting work.
- Update `.ai/state/` after every meaningful work chunk.
