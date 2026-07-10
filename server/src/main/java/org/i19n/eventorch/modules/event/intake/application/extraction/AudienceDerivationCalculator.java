package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.Audience;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.AudienceBreakdownItem;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Canonical reconciliation of the audience section after a planner edit.
 * <p>
 * The {@link Audience} record's compact constructor owns the derivation
 * formulas (onsite/online planning counts, total reach, expected attendance
 * from the primary in-person segment) but only fills nulls — stored values
 * win. After a manual edit the stored derived values are stale, so this
 * calculator rebuilds the record with the derived fields cleared, forcing the
 * single canonical formula to recompute them. It never computes a parallel
 * approximation of its own.
 */
@Component
public class AudienceDerivationCalculator {

    /**
     * Reconciles an edited audience section.
     *
     * @param audience     the audience as stored after the raw section patch
     * @param editedFields the section field names the planner submitted
     * @return an audience whose derived values are consistent with its
     *         segments; when the planner edited {@code expectedAttendance}
     *         while a breakdown exists, the primary in-person segment is
     *         updated to match before derivation so segments stay the source
     *         of truth
     */
    public Audience reconcileAfterEdit(Audience audience, Set<String> editedFields) {
        if (audience == null) return null;

        List<AudienceBreakdownItem> breakdown = audience.breakdown();
        Integer editedExpectedAttendance =
            editedFields.contains("expectedAttendance") ? audience.expectedAttendance() : null;

        if (!breakdown.isEmpty()
            && editedExpectedAttendance != null
            && !editedFields.contains("breakdown")) {
            breakdown = withPrimarySegmentCount(breakdown, editedExpectedAttendance);
        }

        // Derive expected attendance from the segments unless the planner's
        // edited value could not be carried into any segment (no counted
        // segment exists) — the edit must never be silently discarded.
        boolean deriveFromBreakdown = !breakdown.isEmpty()
            && (editedExpectedAttendance == null
                || CorporateEventNormalization.primaryAudienceSegmentIndex(breakdown) >= 0);

        return new Audience(
            deriveFromBreakdown ? null : audience.expectedAttendance(),
            audience.attendanceRange(),
            audience.audienceProfile(),
            audience.audienceSegments(),
            breakdown,
            null,
            null,
            null,
            audience.language(),
            audience.demographics()
        );
    }

    private List<AudienceBreakdownItem> withPrimarySegmentCount(
        List<AudienceBreakdownItem> breakdown,
        int count
    ) {
        int primaryIndex =
            CorporateEventNormalization.primaryAudienceSegmentIndex(breakdown);
        if (primaryIndex < 0) return breakdown;

        AudienceBreakdownItem primary = breakdown.get(primaryIndex);
        List<AudienceBreakdownItem> updated = new ArrayList<>(breakdown);
        updated.set(primaryIndex, new AudienceBreakdownItem(
            primary.label(),
            count,
            primary.mode(),
            primary.planningUses()
        ));
        return List.copyOf(updated);
    }
}
