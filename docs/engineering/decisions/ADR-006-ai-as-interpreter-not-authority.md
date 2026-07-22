# ADR-006: Treat Plan Agent AI as structured interpreter, not execution authority

- **Date**: 2026-05-22
- **Status**: Accepted — current, and the policy every later AI-integration decision (ADR-007, ADR-012) explicitly reaffirms

## Context

Regex-first Plan Agent extraction created repeated false negatives and false positives for natural-language intake, while free-form AI output could not safely be allowed to control application actions directly.

## Options considered

1. Continue expanding Java regex extraction.
2. Let AI directly drive event creation.
3. Introduce a structured AI interpretation contract with backend validation. **Accepted.**

## Decision

The Plan Agent asks AI for a typed `PlanAgentInterpretation` containing intent, extracted fields, confidence, ambiguities, and a suggested next action. Java remains authoritative for field validation, draft merging, missing-field readiness, service templates, and execution. The existing deterministic extraction path is retained as a fallback.

## Consequences

The architecture can handle natural language more flexibly without letting AI mutate application state directly. Future RAG or fine-tuning work can improve the interpreter contract without changing the public Plan Agent API.

## Why this decision outlived three product-strategy rewrites

ADR-007, ADR-012, and ADR-014 each replaced the *application* model, but every one of them reaffirms this same AI-placement policy without modification: AI never mutates the database, never sits in the critical path for state transitions, and always has a deterministic Java fallback. It's the one architectural rule in the project's history that survived every rewrite untouched — see [`architecture/backend-architecture.md`](../architecture/backend-architecture.md) for how it's implemented today via `CorporateEventAIPort` and its four gateway adapters.

---
*Source: `.ai/memory/decisions.md`.*
