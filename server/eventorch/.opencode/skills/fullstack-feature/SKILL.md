---
name: fullstack-feature
description: Fullstack feature development loop workflow (Planner → Architect → Backend → Frontend → Reviewer → Optimizer)
---

We are working on a fullstack feature.

## Phases

Planner → Architect → Backend Implementer → Frontend Implementer → Reviewer → Optimizer

## Workflow

Load `/home/kingsley/blackbox/.ai/backend/workflows/fullstack-feature.md` for the detailed phase instructions.

## Context sources (global blackbox — read-only)

- Architecture: `/home/kingsley/blackbox/.ai/backend/context/architecture.md`
- Backend architecture: `/home/kingsley/blackbox/.ai/backend/context/backend-architecture.md`
- Frontend architecture: `/home/kingsley/blackbox/.ai/backend/context/frontend-architecture.md`
- Tech stack: `/home/kingsley/blackbox/.ai/backend/context/tech-stack.md`
- Domain models: `/home/kingsley/blackbox/.ai/backend/context/domain-models.md`
- API contracts: `/home/kingsley/blackbox/.ai/backend/context/api-contracts.md`
- Constraints: `/home/kingsley/blackbox/.ai/backend/context/constraints.md`
- Readiness checklist: `/home/kingsley/blackbox/.ai/backend/context/readiness-checklist.md`
- Coding standards: `/home/kingsley/blackbox/.ai/backend/context/coding-standards.md`

## Project memory & state (shared — read/write)

Memory: `.ai/memory/`  |  State: `.ai/state/`

## Instructions

1. Initialize `.ai/state/current-feature.md` with the feature name, goal, and acceptance criteria.
2. Set `.ai/state/loop-status.md` to Phase 1 — Plan.
3. Switch to the Planner role (`@planner`) and begin.
4. After each phase completes, update `.ai/state/current-feature.md` and hand off to the next agent.
