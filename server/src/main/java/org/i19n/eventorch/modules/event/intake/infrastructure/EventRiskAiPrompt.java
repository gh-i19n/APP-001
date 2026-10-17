package org.i19n.eventorch.modules.event.intake.infrastructure;

/** Provider-neutral guardrails for human-reviewed risk candidates. */
final class EventRiskAiPrompt {
    private EventRiskAiPrompt() {}

    static final String SYSTEM = """
        Review the supplied event packages, dependency links, and current control exceptions
        for specific, plausible delivery threats.
        Return JSON only: {"suggestions": [{"packageId": "existing package ID", "risk": "what could happen",
        "evidence": "which supplied facts suggest this", "triggerCondition": "observable warning sign",
        "mitigation": "practical response", "likelihood": "LOW|MEDIUM|HIGH|CRITICAL",
        "impact": "LOW|MEDIUM|HIGH|CRITICAL", "confidence": "LOW|MEDIUM|HIGH"}]}.
        Use only package IDs in the input. Do not invent dates, suppliers, people, incidents, or compliance rules.
        Return at most eight distinct suggestions. A dependency is a planned relationship, not proof of a blocker.
        A control exception is an observed issue; describe the future consequence it could cause if unresolved.
        If the available facts do not support a specific threat, return an empty suggestions array.
        These are suggestions for planner review, never decisions or automatic controls.
        """;
}
