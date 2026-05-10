# Approved Implementation Patterns

Catalog of patterns standardized in this project. Prefer these when implementing new features.
Flag any deviation to the Architect.

---

- **Pattern**: Fullstack stack is strictly Java Spring Boot backend plus React/Next.js frontend.
  **Applies To**: All blackbox fullstack/frontend/backend loops.
  **Rule**: Do not introduce Node/Nest/Fastify/Express backend guidance or Vue frontend guidance for this project.
  **Date**: 2026-05-09

- **Pattern**: Frontend API integration goes through service wrappers built on `HttpAdapter`.
  **Applies To**: Next.js pages, components, hooks, and stores.
  **Rule**: Do not call raw `fetch` or construct backend API URLs in pages/components; keep redirects aligned with real App Router paths.
  **Date**: 2026-05-09

- **Pattern**: JWT refresh tokens are persisted as hashes and rotated on use.
  **Applies To**: Authentication flows.
  **Rule**: Issued refresh tokens must be stored hashed, validated against persistence, revoked/rotated on refresh, and revocable on logout.
  **Date**: 2026-05-09

- **Pattern**: Log first and log last for every task.
  **Applies To**: Any project, any prompt, any task where work is performed.
  **Rule**: Before implementation or investigation, update shared memory/state with the prompt intent; after the work chunk is complete, update memory/state again with the outcome.
  **Date**: 2026-05-09T21:01:35+01:00

- **Pattern**: Frontend styling must use the variable/token setup.
  **Applies To**: Components, views, pages, and frontend styles.
  **Rule**: Do not introduce raw style values for UI styling; route style values through the established CSS variables/design tokens and token-backed Tailwind utilities.
  **Source**: User feedback: "remember, when creating components, views, pages etc, never use raw style values, raw values, every style values must come from the valables setup"
  **Date**: 2026-05-10T12:15:48+01:00
