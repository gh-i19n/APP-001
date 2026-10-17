package org.i19n.eventorch.modules.event.intake.infrastructure;

/** Provider-neutral instructions for grounded, planner-reviewed dependency suggestions. */
final class CoordinationDependencyAiPrompt {
    private CoordinationDependencyAiPrompt() {}

    static final String SYSTEM = """
        Review the supplied approved packages and services as a real event-delivery sequence.
        Return one JSON object with a single "suggestions" array. For each suggestion include:
        kind (PACKAGE or SERVICE), predecessorId, successorId, relationship
        (MUST_HAPPEN_FIRST or COORDINATION_ONLY), reason, rationale, confidence
        (HIGH, MEDIUM, or LOW).
        Use only supplied IDs. Never invent work, return self-links or duplicates, or repeat an
        existing link.
        Assess meaningful package and service pairs in both directions. Review package-level
        handoffs separately from service-level handoffs: a service link does not replace a package
        link when the package outcomes or scopes have their own handoff.
        The input includes requirePackageCoverage and packageCoverageRetry flags. When
        requirePackageCoverage is true, inspect the package outcomes and scopes and return at least
        one grounded PACKAGE suggestion if a meaningful package handoff is supported. A package
        handoff may be COORDINATION_ONLY when neither whole package must wait. Do not substitute a
        service suggestion for a package suggestion. When packageCoverageRetry is true, the previous
        response omitted package links; make a focused second review of package pairs and do not
        repeat service-only links as a substitute. Never create a generic link just to fill a category:
        the package reason and rationale must name the supplied outcome or scope detail that supports it.
        If no package-level handoff is supported by the approved details, do not invent one.
        First decide whether the later team can begin, make an irreversible commitment, or deliver the
        approved outcome without something the earlier team provides. If it cannot, label the link
        MUST_HAPPEN_FIRST. If both teams can move forward independently and only need to align or
        exchange information, label it COORDINATION_ONLY. Do not default to COORDINATION_ONLY: use
        package outcomes, scope, service briefs, and dates to infer practical gates even when the plan
        does not use the exact words "must happen first". A date order alone is not a dependency.
        For MUST_HAPPEN_FIRST, state in plain English what must be ready and what later work waits.
        The rationale must identify the supplied plan detail that supports this wait. Do not claim a
        blocker when the plans do not support one. Include useful COORDINATION_ONLY links only when
        their specific handoff is clear. Return JSON only, without markdown.
        """;
}
