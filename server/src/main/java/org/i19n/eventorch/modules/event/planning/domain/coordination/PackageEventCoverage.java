package org.i19n.eventorch.modules.event.planning.domain.coordination;

import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

/** Derives package event coverage from the active provider services it contains. */
public final class PackageEventCoverage {

    private PackageEventCoverage() {}

    /**
     * Returns the shared service phase, or HYBRID when services span phases.
     * Missing service phases keep package coverage unset until resolved.
     */
    public static PackageScheduleWindow fromServices(
        Collection<ServiceEngagement> engagements
    ) {
        if (engagements == null || engagements.isEmpty()) return null;

        Set<PackageScheduleWindow> phases = EnumSet.noneOf(PackageScheduleWindow.class);
        boolean hasActiveServices = false;
        for (ServiceEngagement engagement : engagements) {
            if (engagement == null || !engagement.isActive()) continue;
            hasActiveServices = true;
            if (engagement.getScheduleWindow() == null) return null;
            phases.add(engagement.getScheduleWindow());
        }
        if (!hasActiveServices || phases.isEmpty()) return null;
        return phases.size() == 1 ? phases.iterator().next() : PackageScheduleWindow.HYBRID;
    }
}
