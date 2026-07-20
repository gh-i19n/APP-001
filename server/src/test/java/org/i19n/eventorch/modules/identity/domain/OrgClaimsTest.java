package org.i19n.eventorch.modules.identity.domain;

import org.i19n.eventorch.modules.identity.domain.OrgClaims.OrgClaim;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class OrgClaimsTest {

    @Test
    void adminHoldsEveryClaim() {
        assertThat(OrgClaims.claimsFor(OrgRole.ORG_ADMIN))
            .containsExactlyInAnyOrder(OrgClaim.values());
    }

    @Test
    void memberHoldsOnlyViewAndCreate() {
        assertThat(OrgClaims.claimsFor(OrgRole.ORG_MEMBER))
            .containsExactlyInAnyOrder(OrgClaim.ORG_MEMBERS_VIEW, OrgClaim.EVENTS_CREATE);
    }

    @Test
    void memberCannotManageOrgOrSeeAllEvents() {
        assertThat(OrgClaims.claimsFor(OrgRole.ORG_MEMBER))
            .doesNotContain(
                OrgClaim.ORG_MEMBERS_MANAGE,
                OrgClaim.ORG_SETTINGS_MANAGE,
                OrgClaim.EVENTS_VIEW_ALL,
                OrgClaim.EVENTS_MANAGE_ALL);
    }

    @Test
    void nullRoleYieldsNoClaims() {
        assertThat(OrgClaims.claimsFor(null)).isEmpty();
        assertThat(OrgClaims.claimValuesFor(null)).isEmpty();
    }

    @Test
    void claimValuesAreDottedStrings() {
        assertThat(OrgClaims.claimValuesFor(OrgRole.ORG_ADMIN))
            .contains("org.members.manage", "events.manage_all", "events.view_all");
    }
}
