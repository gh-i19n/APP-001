---
name: blackbox-fullstack-fullstack-feature
description: Fullstack feature development loop using Planner, Architect, Backend, Frontend, Reviewer, and Optimizer roles. Use inside blackbox-scaffolded fullstack projects when the user asks for fullstack-feature, a matching loop, checkpoint, resume, review, or blackbox workflow behavior.
---

# Blackbox Fullstack Feature

This is a Codex skill for blackbox-scaffolded fullstack projects.

## Startup

1. Read project `AGENTS.md` first if present.
2. Read shared memory:
   - `.ai/memory/decisions.md`
   - `.ai/memory/known-issues.md`
   - `.ai/memory/patterns.md`
3. Read shared state:
   - `.ai/state/current-feature.md`
   - `.ai/state/last-output.md`
   - `.ai/state/loop-status.md`
4. Read relevant blackbox context from `/home/kingsley/blackbox/.ai/fullstack/context/` before coding.

## Role Specs

Role prompt files live in `/home/kingsley/blackbox/.ai/fullstack/agents/`. Codex may not expose arbitrary named subagents in every runtime, so treat these as role specifications:

- Planner: `/home/kingsley/blackbox/.ai/fullstack/agents/planner.md`
- Architect: `/home/kingsley/blackbox/.ai/fullstack/agents/architect.md`
- Backend implementer: `/home/kingsley/blackbox/.ai/fullstack/agents/backend-implementer.md`
- Frontend implementer: `/home/kingsley/blackbox/.ai/fullstack/agents/frontend-implementer.md`
- Reviewer: `/home/kingsley/blackbox/.ai/fullstack/agents/reviewer.md`
- Optimizer: `/home/kingsley/blackbox/.ai/fullstack/agents/optimizer.md`

When native Codex delegation is available, use `worker` for implementation phases and `explorer` for bounded codebase questions. Include the target blackbox role file in the delegated prompt.

## Workflow

Load the matching detailed workflow from `/home/kingsley/blackbox/.ai/fullstack/workflows/` when it exists:

- Fullstack feature: `/home/kingsley/blackbox/.ai/fullstack/workflows/fullstack-feature.md`
- Backend feature: `/home/kingsley/blackbox/.ai/fullstack/workflows/backend-feature.md`
- Frontend feature: `/home/kingsley/blackbox/.ai/fullstack/workflows/frontend-feature.md`
- Bugfix: `/home/kingsley/blackbox/.ai/fullstack/workflows/bugfix.md`
- Agent loop rules: `/home/kingsley/blackbox/.ai/fullstack/workflows/agent-loop.md`

## State Discipline

- Update `.ai/state/current-feature.md` when scope, tasks, blockers, or acceptance criteria change.
- Update `.ai/state/last-output.md` after meaningful work chunks with timestamp, files changed, decisions, and next step.
- Update `.ai/state/loop-status.md` when phase, active role, handoff, or blockers change.
- Append durable lessons to `.ai/memory/known-issues.md`, `.ai/memory/decisions.md`, or `.ai/memory/patterns.md` as appropriate.

## Completion Gate

Before declaring work done, read `/home/kingsley/blackbox/.ai/fullstack/context/readiness-checklist.md` and verify the relevant items.
