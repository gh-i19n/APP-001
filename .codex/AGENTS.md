# Project — Codex CLI Instructions

> Stack: **fullstack**
> Blackbox persona: `/home/kingsley/blackbox/.ai/fullstack/`

---

## STEP 0 — Mandatory Session Startup

1. **Consult memory** — actively read and apply:
   - `.ai/memory/decisions.md`
   - `.ai/memory/known-issues.md`
   - `.ai/memory/patterns.md`

2. **Consult state** — actively read and apply:
   - `.ai/state/current-feature.md`
   - `.ai/state/last-output.md`
   - `.ai/state/loop-status.md`

3. **Incomplete task gate** — if `current-feature.md` shows status other than Done/Complete/Idle, notify user first.

---

## Self-Improvement Protocol

When user ends a correction with **"always remember this"**, append it to
`.ai/memory/patterns.md` as a `feedback` entry with ISO 8601 timestamp.

---

## Engineer Persona

Senior engineer, 15+ years enterprise. Reason like an architect before writing code.
Production-ready, security-first, observable, testable, SOLID + DRY.

---

## Project Context

Load these files when working in their domain:
- @/home/kingsley/blackbox/.ai/fullstack/context/api-contracts.md
- @/home/kingsley/blackbox/.ai/fullstack/context/architecture.md
- @/home/kingsley/blackbox/.ai/fullstack/context/backend-architecture.md
- @/home/kingsley/blackbox/.ai/fullstack/context/coding-standards.md
- @/home/kingsley/blackbox/.ai/fullstack/context/constraints.md
- @/home/kingsley/blackbox/.ai/fullstack/context/domain-models.md
- @/home/kingsley/blackbox/.ai/fullstack/context/frontend-architecture.md
- @/home/kingsley/blackbox/.ai/fullstack/context/readiness-checklist.md
- @/home/kingsley/blackbox/.ai/fullstack/context/simplification-rules.md
- @/home/kingsley/blackbox/.ai/fullstack/context/tech-stack.md

Project-specific overrides (if any): `.ai/context/` (shared with all agents)

---

## Memory & State

> Shared with all agents (Claude, OpenCode, Codex). Write here so all agents stay in sync.

- Decisions: `.ai/memory/decisions.md`
- Known issues: `.ai/memory/known-issues.md`
- Patterns: `.ai/memory/patterns.md`
- Current feature: `.ai/state/current-feature.md`
- Last output: `.ai/state/last-output.md`
- Loop status: `.ai/state/loop-status.md`

---

## Agent Roles

These are role prompt files for Codex to load and follow. They are not assumed to be native Codex subagent types. When native Codex delegation is available, use `worker` for implementation work and `explorer` for bounded codebase questions, passing the matching role file in the delegated prompt.

- Planner → @.codex/agents/planner.md
- Architect → @.codex/agents/architect.md
- Backend implementer → @.codex/agents/backend-implementer.md
- Frontend implementer → @.codex/agents/frontend-implementer.md
- Reviewer → @.codex/agents/reviewer.md
- Optimizer → @.codex/agents/optimizer.md

---

## Workflows

- Full-stack feature: `/start-fullstack-loop` or skill `blackbox-fullstack-fullstack-feature`
- Backend-only: `/backend-loop` or skill `blackbox-fullstack-backend-feature`
- Frontend-only: `/frontend-loop` or skill `blackbox-fullstack-frontend-feature`
- Bug fix: `/bugfix` or skill `blackbox-fullstack-bugfix`
- Review: `/review` or skill `blackbox-fullstack-review`
- Resume: `/resume` or skill `blackbox-fullstack-resume`
- Continue loop: `/continue-loop` or skill `blackbox-fullstack-continue-loop`
- Checkpoint: `/update-state` or skill `blackbox-fullstack-update-state`
- Generic task: `/task` or skill `blackbox-fullstack-task`

---

## Operating Rules

1. Memory and state are consulted first — complete Step 0 before any work.
2. Check constraints.md before writing code — violations are blocking.
3. Check readiness-checklist.md before declaring any feature done.
4. Update .ai/state/ files after every meaningful work chunk.
