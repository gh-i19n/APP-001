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
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "service_requirements")
@Getter
@Setter
@NoArgsConstructor
public class ServiceRequirement extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "service_name", nullable = false, length = 255)
    private String serviceName;

    @Column(name = "service_code", length = 120)
    private String serviceCode;

    @Column(nullable = false, length = 50)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ServiceRequirementStatus status = ServiceRequirementStatus.REQUIRED;

    @Enumerated(EnumType.STRING)
    @Column(name = "lifecycle_status", nullable = false, length = 30)
    private ServiceRequirementLifecycle lifecycleStatus = ServiceRequirementLifecycle.IDENTIFIED;

    @Enumerated(EnumType.STRING)
    @Column(name = "required_phase", nullable = false, length = 20)
    private PhaseScope requiredPhase = PhaseScope.PLANNING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority priority = Priority.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ServiceTiming timing = ServiceTiming.PRE_EVENT;

    /**
     * The chart-of-accounts heading this service reports under.
     *
     * The same heading its budget line uses, so a service and the money funding
     * it can be read against each other — the disconnect the workstream layer
     * created. Nullable because a planner-created service may not be placed
     * yet: unplaced is a state to surface, not to guess at.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "capability_type", length = 60)
    private EventCapability capabilityType;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "source_json", columnDefinition = "TEXT")
    private String sourceJson;

    @Column(name = "owner_json", columnDefinition = "TEXT")
    private String ownerJson;

    @Column(name = "provider_json", columnDefinition = "TEXT")
    private String providerJson;

    @Column(name = "scope_json", columnDefinition = "TEXT")
    private String scopeJson;

    @Column(name = "requirements_json", columnDefinition = "TEXT")
    private String requirementsJson;

    @Column(name = "deliverables_json", columnDefinition = "TEXT")
    private String deliverablesJson;

    @Column(name = "acceptance_criteria_json", columnDefinition = "TEXT")
    private String acceptanceCriteriaJson;

    @Column(name = "timing_details_json", columnDefinition = "TEXT")
    private String timingDetailsJson;

    @Column(name = "dependencies_json", columnDefinition = "TEXT")
    private String dependenciesJson;

    @Column(name = "constraints_json", columnDefinition = "TEXT")
    private String constraintsJson;

    @Column(name = "risk_ids_json", columnDefinition = "TEXT")
    private String riskIdsJson;

    @Column(name = "budget_line_ids_json", columnDefinition = "TEXT")
    private String budgetLineIdsJson;

    @Column(name = "programme_item_ids_json", columnDefinition = "TEXT")
    private String programmeItemIdsJson;

    @Column(name = "missing_field_ids_json", columnDefinition = "TEXT")
    private String missingFieldIdsJson;

    @Column(name = "coordination_rules_json", columnDefinition = "TEXT")
    private String coordinationRulesJson;

    @Column(name = "readiness_json", columnDefinition = "TEXT")
    private String readinessJson;

    @Column(name = "lifecycle_json", columnDefinition = "TEXT")
    private String lifecycleJson;

    @Column(name = "validation_warnings_json", columnDefinition = "TEXT")
    private String validationWarningsJson;

    @Column(name = "risk_if_missing", columnDefinition = "TEXT")
    private String riskIfMissing;

    @Column(name = "suggested_owner_role", length = 100)
    private String suggestedOwnerRole;

    @Column(name = "is_subtype_specific", nullable = false)
    private boolean subtypeSpecific;

    @Column(nullable = false)
    private boolean active = true;

    /** The planning team member responsible for tracking and accepting this service. ADR-012 service.ownerId. */
    @Column(name = "assigned_team_member_id")
    private UUID assignedTeamMemberId;

    /** FK reference to the Budget tool's BudgetLine that funds this service. */
    @Column(name = "budget_line_id")
    private UUID budgetLineId;

    /**
     * How much of the funding line this service is costed at — its work-package
     * budget in control-account terms.
     *
     * Null means "not yet costed" and is deliberately distinct from zero, which
     * means "costed at nothing". Whatever a line has left after its services is a
     * planning package: money committed to the lane but not yet decomposed, which
     * is a normal mid-planning state rather than an error.
     */
    @Column(name = "allocated_amount", precision = 20, scale = 2)
    private BigDecimal allocatedAmount;

    /** FK reference to the accepted Proposal for this service. Set by ProposalService.acceptProposal(). */
    @Column(name = "accepted_proposal_id")
    private UUID acceptedProposalId;

    /** FK reference to the active client Approval request for this service. */
    @Column(name = "approval_request_id")
    private UUID approvalRequestId;

    /** Latest structured output generated by the service workspace tool. */
    @Column(name = "workspace_brief_json", columnDefinition = "TEXT")
    private String workspaceBriefJson;

    /**
     * The short human-readable handle shown beside a service on the plan (e.g.
     * {@code AVPR-5BC2}): four letters from its name, then four hex characters
     * of its id to keep two similarly-named services apart.
     *
     * <p>Lives on the entity because more than one caller now creates services —
     * plan generation, the planner's own "add service" action, and the budget
     * import that turns resolved uncatalogued scope into a service. A second
     * copy of this formula elsewhere would drift, and codes that drift stop
     * being usable as the handle planners quote to each other.
     */
    public static String generateServiceCode(String name, UUID id) {
        String alpha = name == null ? "" : name.toUpperCase().replaceAll("[^A-Z]", "");
        String prefix = alpha.isEmpty() ? "SRVC"
                : alpha.length() >= 4 ? alpha.substring(0, 4)
                        : (alpha + "XXXX").substring(0, 4);
        String idHex = id.toString().replace("-", "").toUpperCase();
        return prefix + "-" + idHex.substring(0, 4);
    }
}
