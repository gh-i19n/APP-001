package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Version;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "workstreams")
@Getter
@Setter
@NoArgsConstructor
public class Workstream extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(name = "workstream_code", length = 120)
    private String workstreamCode;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "owner_role", length = 100)
    private String ownerRole;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority priority = Priority.MEDIUM;

    @Column(nullable = false)
    private boolean archived = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "capability_type", length = 60)
    private EventCapability capabilityType;

    /**
     * The chart-of-accounts heading this lane reports under.
     *
     * A workstream is the control account in the budget model — the place money is
     * baselined and where variance becomes somebody's responsibility. Several lanes
     * may share one heading, but a lane belongs to exactly one, so a cost can never
     * be attributed two ways.
     *
     * Nullable because a planner-created lane may not have been placed yet. That is
     * a state to surface, not to guess at: filing money under the wrong heading is
     * worse than showing it as unplaced.
     */
    @Column(name = "cost_category_id")
    private UUID costCategoryId;

    /** The planning team member who leads this workstream. */
    @Column(name = "lead_team_member_id")
    private UUID leadTeamMemberId;
}
