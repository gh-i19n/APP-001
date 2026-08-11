package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Defines one person's stable authority inside a Delivery Package. Functional
 * job titles remain editable on the event-team member and do not grant access.
 */
public enum PackageTeamRole {
    ACCOUNTABLE,
    RESPONSIBLE,
    CONTRIBUTOR,
    REVIEWER,
    OBSERVER;

    /** Returns whether this package member may own executable internal work. */
    public boolean canOwnTask() {
        return this == ACCOUNTABLE || this == RESPONSIBLE || this == CONTRIBUTOR;
    }
}
