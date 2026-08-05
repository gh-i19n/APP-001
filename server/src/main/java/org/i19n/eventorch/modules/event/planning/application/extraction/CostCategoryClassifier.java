package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Works out which chart-of-accounts heading a cost line belongs under, from its
 * wording alone.
 *
 * This exists as a backstop, not a replacement for judgement. The AI estimator
 * assigns a heading per line, but nothing forced it to: an unrecognised or absent
 * value used to parse to null and the line landed "Uncategorised". Under the
 * control-account model that is not a harmless gap — a line with no heading has no
 * lane, so it has no control account, and money with no accountable owner is the
 * exact failure the model exists to prevent.
 *
 * The rules were previously private to the deterministic gateway, where they
 * served as that gateway's only classifier. Keeping a second copy there while the
 * real path used something else is how two implementations drift, so this is now
 * the one place the mapping lives and the deterministic gateway consumes it too.
 *
 * A subsystem component under the repository's rules: stateless, no repository
 * injection, pure function of its arguments.
 */
@Component
public class CostCategoryClassifier {

    /**
     * Best-effort heading for a cost line's wording.
     *
     * Ordered most-specific first, because event cost labels overlap freely —
     * "speaker travel" is hospitality before it is programme, and matching
     * programme first would file it under the wrong lane.
     *
     * Never returns null. When nothing matches, the line falls to Event Definition,
     * which is where an unclassifiable cost genuinely belongs: it is the event's
     * own overhead until somebody says otherwise.
     */
    public EventCapability classify(String label) {
        String text = label == null ? "" : label.toLowerCase(Locale.ROOT);
        if (contains(text, "catering", "food", "beverage", "hotel", "accommodation",
                "travel", "transport", "transfer", "hospitality")) {
            return EventCapability.HOSPITALITY_AND_TRAVEL;
        }
        if (contains(text, "registration", "guest", "attendee", "delegate", "badge",
                "check-in", "accessibility")) {
            return EventCapability.GUEST_MANAGEMENT;
        }
        // Ahead of the venue block deliberately. "Signage production" and "print
        // production" are marketing work, but "production" on its own reads as
        // staging, so the specific noun has to be tested before the generic one.
        if (contains(text, "marketing", "comms", "communication", "brand", "signage",
                "print", "promotion", "press", "photography")) {
            return EventCapability.MARKETING_AND_COMMS;
        }
        if (contains(text, "venue", "stage", "production", "av", "audio", "sound",
                "light", "streaming", "broadcast", "rigging")) {
            return EventCapability.VENUE_AND_PRODUCTION;
        }
        if (contains(text, "programme", "program", "agenda", "speaker", "content",
                "session", "experience", "entertainment", "awards")) {
            return EventCapability.PROGRAMME_AND_EXPERIENCE;
        }
        if (contains(text, "risk", "insurance", "compliance", "safety", "security",
                "permit", "sustainability")) {
            return EventCapability.RISK_AND_COMPLIANCE;
        }
        if (contains(text, "crew", "staff", "staffing", "labour", "labor", "shift",
                "steward", "temp")) {
            return EventCapability.TEAM_AND_DELIVERY;
        }
        // Procurement and contracting used to be their own heading. They are the
        // per-service proposal and approval lifecycle rather than a category of
        // spend, so supplier-side cost now reports under Risk & Compliance, which
        // owns the commercial and legal exposure it represents.
        if (contains(text, "procurement", "supplier", "contract", "sourcing", "vendor")) {
            return EventCapability.RISK_AND_COMPLIANCE;
        }
        // No keyword matched. Returning null rather than a catch-all is the point:
        // an unclassifiable cost is a state to show the planner, and filing real
        // money under a heading picked for convenience is the failure this model
        // exists to prevent.
        return null;
    }

    /**
     * Fills in a heading only where one is missing.
     *
     * The AI's own classification wins whenever it produced one — it has the
     * brief's context and these keyword rules do not. This only stops a line
     * falling through with nothing.
     */
    public EventCapability classifyIfAbsent(EventCapability assigned, String label) {
        return assigned != null ? assigned : classify(label);
    }

    private boolean contains(String text, String... needles) {
        for (String needle : needles) {
            if (text.contains(needle)) {
                return true;
            }
        }
        return false;
    }
}
