package org.i19n.eventorch.modules.identity.domain;

import org.i19n.eventorch.modules.identity.domain.model.OrgRole;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * The canonical org-role → claims mapping. Claims are what authorization
 * consults — roles are just named bundles of claims. This is the single
 * authoritative definition (mirrors {@code EventPermissions.permissionsFor}
 * for the event layer); no other code may derive org-level capability from a
 * role string.
 */
public final class OrgClaims {

    private OrgClaims() {
    }

    public enum OrgClaim {
        ORG_SETTINGS_MANAGE("org.settings.manage"),
        ORG_MEMBERS_MANAGE("org.members.manage"),
        ORG_MEMBERS_VIEW("org.members.view"),
        EVENTS_CREATE("events.create"),
        EVENTS_VIEW_ALL("events.view_all"),
        EVENTS_MANAGE_ALL("events.manage_all");

        private final String value;

        OrgClaim(String value) {
            this.value = value;
        }

        public String value() {
            return value;
        }
    }

    public static Set<OrgClaim> claimsFor(OrgRole role) {
        if (role == null) {
            return Set.of();
        }
        return switch (role) {
            case ORG_ADMIN -> EnumSet.allOf(OrgClaim.class);
            case ORG_MEMBER -> EnumSet.of(
                OrgClaim.ORG_MEMBERS_VIEW,
                OrgClaim.EVENTS_CREATE
            );
        };
    }

    /** Claim values as strings, for token/session payloads. */
    public static List<String> claimValuesFor(OrgRole role) {
        return claimsFor(role).stream().map(OrgClaim::value).sorted().toList();
    }
}
