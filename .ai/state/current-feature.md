# Current Feature Context

**Feature Name**: Planning Graph Core brainstorming
**Status**: Complete
**Started**: 2026-05-18T08:05:00+01:00

## Goal

Define the next Eventorch Planning Phase feature direction: service dependency graph, graph
validation, vendor-readiness, and execution blueprint output.

## Scope

- Brainstorm the planning graph model against current implementation.
- Avoid duplicating existing Event/Service/ServiceDependency tables.
- Identify the next backend-first feature slice.
- Implement Planning Graph Core backend read model inside `modules/event`.
- Return one planning snapshot with services, dependencies, readiness, warnings, and graph projection.

## Acceptance Criteria

- [x] Agree on terminology and model mapping.
- [x] Define MVP backend slice.
- [x] Identify follow-up frontend graph visualization slice.
- [x] Add dependency reason/critical metadata where needed.
- [x] Add planning snapshot DTO/application service/controller endpoint.
- [x] Add validation/readiness warnings for graph response.
- [x] Add focused backend tests.
- [x] Keep graph and plan synchronized through the same backend planning state.
- [x] Clean server folder structure so application packages no longer depend on interface DTOs.
- [x] Remove records from application packages.
- [x] Organize domain packages into `model`, `enums`, `exception`, `service`, `event`, and `port` subfolders.

## Outcome

Backend slice complete. `PlanningSnapshot` is now the canonical read model for the planning
workspace. It reads existing `Event`, `Service`, and `ServiceDependency` state, calculates
readiness/warnings, and returns both plan and graph projections from the same source of truth.
Server structure cleanup complete: application services now depend on commands/results/domain
objects instead of interface DTOs, and application records were converted to classes.
Domain structure cleanup complete: flat domain packages were split into specific subpackages
across event, invitation, organization, and provider modules.
