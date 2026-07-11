package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.Audience;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * Canonical reconciliation of the audience section after a planner edit.
 * <p>
 * The {@link Audience} record's compact constructor owns the derivation
 * formulas (on-site / online planning counts and total reach) but only fills
 * nulls — stored values win. After a manual edit the stored derived values are
 * stale, so when a segmented breakdown exists this calculator rebuilds the
 * record with the derived counts cleared, forcing the single canonical formula
 * to recompute them from the segments (the source of truth). Without a
 * breakdown the stored counts <em>are</em> the source values and are kept. It
 * never computes a parallel approximation of its own.
 */
@Component
public class AudienceDerivationCalculator {

    /**
     * Reconciles an edited audience section.
     *
     * @param audience     the audience as stored after the raw section patch
     * @param editedFields the section field names the planner submitted
     * @return an audience whose derived counts are consistent with its segments
     */
    public Audience reconcileAfterEdit(Audience audience, Set<String> editedFields) {
        if (audience == null) return null;

        // With a segmented breakdown the segments are the source of truth: clear
        // the derived counts so the canonical formula recomputes on-site / online
        // / reach from the (possibly edited) segments. Without a breakdown the
        // stored counts are the source values and must be preserved.
        boolean hasBreakdown = !audience.breakdown().isEmpty();
        return new Audience(
            audience.attendanceRange(),
            audience.audienceProfile(),
            audience.audienceSegments(),
            audience.breakdown(),
            hasBreakdown ? null : audience.onsitePlanningCount(),
            hasBreakdown ? null : audience.onlinePlanningCount(),
            hasBreakdown ? null : audience.totalReach(),
            audience.language(),
            audience.demographics()
        );
    }
}
