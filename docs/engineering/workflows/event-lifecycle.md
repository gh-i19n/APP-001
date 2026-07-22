# 5C Event Lifecycle State Machine

## Business Problem

Real event planning doesn't happen in a straight line, but it does have a natural progression (concept → coordination → live execution → closeout) with real gates between phases (a client has to approve the concept before real vendor money gets committed). The product needed one coherent state model that all five stages, all business capabilities (budget, risk, approvals), and all UI navigation could hang off — not five disconnected mini-apps. See [ADR-014](../decisions/ADR-014-5c-lifecycle-application-model.md).

## Technical Complexity: Senior-level

`Event.currentStage()` is derived, not stored, eliminating an entire class of state-drift bugs. The stage model coexists with two legacy representations (`EventPhase`, `EventStatus`) that are one-way-synced rather than deleted outright — a live migration strategy, not a green-field design. Gate rules (`markStageReady`, `completeStage`) enforce valid transitions in the domain model itself. See [`../architecture/backend-architecture.md`](../architecture/backend-architecture.md#the-5c-lifecycle-as-a-live-state-machine-migration).

## Engineering Concepts Demonstrated

- State machine design
- Derived vs. stored state
- Domain-driven aggregate design
- Backward-compatible schema migration strategy
- Invariant enforcement inside entities rather than at the edges

## Portfolio Value

**High.** This is the single best system-design story in the codebase. Strong for a technical article titled something like "Migrating a live state machine without a big-bang cutover" — see [`../engineering-stories.md`](../engineering-stories.md).
