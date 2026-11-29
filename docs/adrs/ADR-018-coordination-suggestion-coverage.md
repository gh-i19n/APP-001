# ADR-018: Coordination suggestion coverage and AI fallback

## Status

Accepted

## Context

An AI provider may return a valid but empty list even when the approved event
contains multiple packages and services that need cross-workstream planning.
The earlier prompt treated only explicit prerequisites as useful and allowed
an empty answer, leaving the Lead Planner without the coordination prompts the
setup flow exists to provide. Provider unavailability also should not prevent
the planner from reviewing possible handoffs.

## Decision

- Ask the AI for at least one package handoff when multiple packages are
  available and at least one service handoff across packages when those
  services exist.
- Treat non-blocking coordination as a useful handoff when a hard prerequisite
  is not established. Only mark a link blocking when the approved plans support
  a real prerequisite.
- If the provider is unavailable, returns no suggestions, or omits an eligible
  link type, prepare a small number of low-confidence, non-blocking planning
  prompts from the approved work descriptions and dates.
- Label those prompts as Eventorch-generated. They remain unchecked and are
  never applied without planner review.
- Do not create a dependency suggestion when there is no eligible distinct pair
  or when an existing link or cycle prevents it.

## Consequences

- The planner receives reviewable prompts instead of an empty AI result when
  the approved plan has eligible work pairs.
- Fallbacks are explicitly described as planning prompts, not AI conclusions or
  proven prerequisites.
- Provider unavailability no longer blocks this review step, while an event
  with no eligible pair may still have nothing to connect.
