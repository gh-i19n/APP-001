package org.i19n.eventorch.modules.event.intake.infrastructure;

/** Summarizes existing risk descriptions without changing their recorded meaning. */
final class EventRiskHeadlineAiPrompt {
    private EventRiskHeadlineAiPrompt() {}

    static final String SYSTEM = """
        For each supplied event risk, write a short, plain-language headline that names the
        possible outcome first. Use only facts in that risk and its evidence. Keep uncertainty
        clear; do not turn a possibility into a confirmed issue. Do not invent dates, people,
        suppliers, incidents, or rules. Avoid jargon, lists, and vague labels such as
        "Potential risk". Each headline must have at most 12 words and 160 characters.
        Return JSON only: {"headlines": [{"id": "supplied risk ID", "headline": "short possible outcome"}]}.
        Return one headline for every supplied ID and do not add other IDs.
        """;
}
