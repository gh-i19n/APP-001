package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPermission;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventAuthorizationAction;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ConceptInternalReviewRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.EnumSet;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRoleScope;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component("eventPerms")
@RequiredArgsConstructor
public class EventPermissions {

    private static final Pattern SLUG_ID_SUFFIX_PATTERN = Pattern.compile(".*-([0-9a-fA-F]{6})$");

    private static final Logger authorizationAudit =
        LoggerFactory.getLogger("eventorch.authorization.audit");

    private final TenantContext tenantContext;
    private final MembershipService membershipService;
    private final EventTeamMemberRepository teamMemberRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlanningIssuePort planningIssueRepository;
    private final ServiceRequirementPort serviceRequirementPort;
    private final TaskPort taskPort;
    private final ConceptInternalReviewRepository conceptInternalReviewRepository;
    private final CoordinationCommercialPort coordinationCommercialPort;
    private final ProcurementPort procurementPort;
    private final AuthorizationAuditService authorizationAuditService;
    private final EventCustomRoleService customRoleService;

    /** Checks permission against a direct event ID. */
    public boolean can(UUID eventId, String permission) {
        UUID userId = tenantContext.getUserId();
        if (userId == null || eventId == null) return false;

        UUID organizationId = tenantContext.getOrganizationId();
        if (organizationId == null
            || !eventRepository.existsByIdAndOrganizationId(eventId, organizationId)) return false;
        // Tenancy isolation: without an ACTIVE membership in the token's org,
        // nothing is granted — a leftover event team row must never outlive a
        // revoked org membership.
        if (!membershipService.isMember(userId, organizationId)) return false;

        if (membershipService.hasClaim(userId, organizationId, OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) {
            return true;
        }

        return teamMemberRepository.findByUserIdAndEventId(userId, eventId)
            .map(m -> roleGrants(m.getEventRole(), EventPermission.valueOf(permission)))
            .orElse(false);
    }

    /** Checks permission when the caller has a slug or UUID string. */
    public boolean canByEventIdOrSlug(String idOrSlug, String permission) {
        return canEventAction(idOrSlug, legacyAction(permission));
    }

    /** Custom event roles are visible and managed only by this event's Lead Planner. */
    public boolean isLeadPlanner(String idOrSlug) {
        UUID eventId = resolveEventId(idOrSlug);
        UUID userId = tenantContext.getUserId();
        UUID organizationId = tenantContext.getOrganizationId();
        return eventId != null && userId != null && organizationId != null
            && membershipService.isMember(userId, organizationId)
            && roleOf(eventId, userId) == EventRole.LEAD_PLANNER;
    }

    /**
     * Evaluates a lifecycle capability against the caller's event role.
     *
     * <p>This is the shared policy entry point for stage-level actions. Resource
     * scoped actions, such as package delivery, use a more specific method
     * below so a role never grants access outside its assigned work.</p>
     */
    public boolean canEventAction(String idOrSlug, String action) {
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null) return false;
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        UUID organizationId = tenantContext.getOrganizationId();
        if (organizationId == null || !membershipService.isMember(userId, organizationId)) {
            audit(eventId, userId, action, "DENY", null, "inactive_organization_membership");
            return false;
        }
        EventAuthorizationAction requested;
        try {
            requested = EventAuthorizationAction.valueOf(action);
        } catch (IllegalArgumentException | NullPointerException exception) {
            audit(eventId, userId, action, "DENY", null, "unknown_action");
            return false;
        }
        if (membershipService.hasClaim(
            userId,
            organizationId,
            OrgClaims.OrgClaim.EVENTS_MANAGE_ALL
        )) {
            return true;
        }
        EventRole role = roleOf(eventId, userId);
        if (role == null) {
            audit(eventId, userId, action, "DENY", null, "no_event_membership");
            return false;
        }
        boolean granted = grantsEventAction(role, requested)
            || customRoleService.grants(eventId, userId, requested, null, null);
        authorizationAudit.info(
            "event_authorization decision={} userId={} eventId={} action={} role={}",
            granted ? "ALLOW" : "DENY", userId, eventId, action, role);
        audit(eventId, userId, action, granted ? "ALLOW" : "DENY", role.name(),
            granted ? null : "role_not_permitted");
        return granted;
    }

    /**
     * Encodes the canonical event-role matrix in one backend decision table.
     *
     * <p>Delivery Leads govern delivery and operational risk, but Concept,
     * commercial authority, team administration, lifecycle transitions, and
     * final acceptance remain with the accountable Lead Planner.</p>
     */
    private boolean grantsEventAction(
        EventRole role,
        EventAuthorizationAction action
    ) {
        return switch (role) {
            case LEAD_PLANNER -> true;
            case DELIVERY_LEAD -> switch (action) {
                case VIEW_EVENT, VIEW_CONTROL_CENTRE, COMMENT, POST_TO_FEED,
                     MANAGE_DEPENDENCIES, MANAGE_RISKS,
                     MANAGE_PACKAGE_TEAM, MANAGE_ASSIGNED_DELIVERY -> true;
                case EDIT_CONCEPT, MANAGE_TEAM, GOVERN_COORDINATION,
                     MANAGE_ASSIGNED_PACKAGE, SUBMIT_PACKAGE_FOR_REVIEW,
                     CONFIRM_PACKAGE_PLAN,
                     MANAGE_SERVICE_SOURCING, ACCEPT_PACKAGE_OUTPUT, MANAGE_COMMERCIALS,
                     MANAGE_LIFECYCLE, APPROVE_PLAN -> false;
            };
            case COLLABORATOR, REVIEWER ->
                action == EventAuthorizationAction.VIEW_EVENT
                    || action == EventAuthorizationAction.COMMENT;
            case OBSERVER -> action == EventAuthorizationAction.VIEW_EVENT;
        };
    }

    /** Persists the policy decision while keeping audit failure non-blocking. */
    private void audit(UUID eventId, UUID userId, String action, String decision,
                       String role, String reason) {
        try {
            authorizationAuditService.record(
                tenantContext.getOrganizationId(), eventId, userId, action,
                decision, role, reason);
        } catch (RuntimeException exception) {
            authorizationAudit.warn(
                "event_authorization_audit_persist_failed eventId={} action={}",
                eventId, action, exception);
        }
    }

    /**
     * Applies the scoped event policy to a package action.
     *
     * <p>Lead and delivery planners govern the portfolio. Collaborators
     * receive authority from the package assignment they hold,
     * so an invitation does not accidentally grant access to every package in
     * the event.</p>
     *
     * <p>Runs read-only transactional because it is invoked from
     * {@code @PreAuthorize} SpEL, which executes before the controller opens
     * its own transaction. With open-in-view disabled, the raw-EntityManager
     * package/team lookups below have no session to run in and would throw
     * (surfacing as a 500 instead of a clean allow/deny). Opening a read-only
     * transaction here gives the whole permission evaluation one session; when
     * this method is reached from an already-transactional caller it simply
     * joins that transaction.</p>
     */
    @Transactional(readOnly = true)
    public boolean canPackageAction(
        String idOrSlug,
        UUID packageId,
        String action
    ) {
        UUID eventId = resolveEventId(idOrSlug);
        // Missing or invalid route identifiers deny access before any role or
        // package lookup; they never bypass the authorization checks below.
        if (eventId == null || packageId == null) return false;
        UUID userId = tenantContext.getUserId();
        if (userId == null || !can(eventId, EventPermission.READ.name())) return false;

        EventAuthorizationAction requested;
        try {
            requested = EventAuthorizationAction.valueOf(action);
        } catch (IllegalArgumentException | NullPointerException exception) {
            return false;
        }

        var deliveryPackage = coordinationCommercialPort
            .findPackageByIdAndEventId(packageId, eventId)
            .orElse(null);
        if (deliveryPackage == null) return false;

        if (requested == EventAuthorizationAction.VIEW_EVENT
            || requested == EventAuthorizationAction.COMMENT) return true;
        if (requested != EventAuthorizationAction.SUBMIT_PACKAGE_FOR_REVIEW
            && membershipService.hasClaim(userId, tenantContext.getOrganizationId(),
                OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) return true;
        if (customRoleService.grants(eventId, userId, requested, packageId, null)) return true;
        EventRole eventRole = roleOf(eventId, userId);
        if (requested == EventAuthorizationAction.POST_TO_FEED
            && eventRole != null
            && grantsEventAction(eventRole, requested)) {
            return true;
        }
        if (requested != EventAuthorizationAction.SUBMIT_PACKAGE_FOR_REVIEW
            && hasPortfolioAuthority(eventId, requested)) return true;

        var packageMember = coordinationCommercialPort.findActivePackageTeam(packageId).stream()
            .filter(item -> item.getTeamMemberId() != null)
            .filter(item -> teamMemberRepository.findById(item.getTeamMemberId())
                .map(member -> userId.equals(member.getUserId()))
                .orElse(false))
            .findFirst()
            .orElse(null);
        if (packageMember == null) return false;

        return switch (packageMember.getRole()) {
            case ACCOUNTABLE ->
                requested == EventAuthorizationAction.MANAGE_PACKAGE_TEAM
                    || requested == EventAuthorizationAction.MANAGE_ASSIGNED_PACKAGE
                    || requested == EventAuthorizationAction.SUBMIT_PACKAGE_FOR_REVIEW
                    || requested == EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY
                    || requested == EventAuthorizationAction.POST_TO_FEED;
            case RESPONSIBLE ->
                requested == EventAuthorizationAction.MANAGE_ASSIGNED_PACKAGE
                    || requested == EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY
                    || requested == EventAuthorizationAction.POST_TO_FEED;
            case CONTRIBUTOR ->
                requested == EventAuthorizationAction.POST_TO_FEED;
            case REVIEWER ->
                requested == EventAuthorizationAction.ACCEPT_PACKAGE_OUTPUT
                    || requested == EventAuthorizationAction.POST_TO_FEED;
            case OBSERVER -> false;
        };
    }

    /**
     * Admits exactly two actors to a package's private leadership thread: the
     * event's Lead Planner (by assignment or team role, never by package
     * membership) and the currently assigned ACCOUNTABLE package member.
     * Generic package discussion permission grants nothing here.
     *
     * <p>Read-only transactional for the same reason as
     * {@link #canPackageAction}: it is invoked from {@code @PreAuthorize} and
     * reads through session-backed ports.</p>
     */
    @Transactional(readOnly = true)
    public boolean canLeadershipThread(String idOrSlug, UUID packageId) {
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || packageId == null) return false;
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        UUID organizationId = tenantContext.getOrganizationId();
        if (!membershipService.isMember(userId, organizationId)) return false;
        Event event = eventRepository
            .findByIdAndOrganizationId(eventId, organizationId)
            .orElse(null);
        if (event == null) return false;
        if (userId.equals(event.getLeadPlannerId())) return true;
        if (teamMemberRepository.findByUserIdAndEventId(userId, eventId)
            .map(member -> member.getEventRole() == EventRole.LEAD_PLANNER)
            .orElse(false)) {
            return true;
        }
        return coordinationCommercialPort
            .findPackageByIdAndEventId(packageId, eventId)
            .map(ignored -> coordinationCommercialPort
                .findActivePackageTeam(packageId).stream()
                .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
                .filter(member -> member.getTeamMemberId() != null)
                .anyMatch(member -> teamMemberRepository
                    .findById(member.getTeamMemberId())
                    .map(teamMember -> userId.equals(teamMember.getUserId()))
                    .orElse(false)))
            .orElse(false);
    }

    /**
     * Admits active package-team members of any role to the package team
     * thread. The Lead Planner is admitted only when genuinely assigned to
     * the team; the event role alone grants nothing here. Observers pass this
     * gate and stay read-only through the posting rule in the service.
     *
     * <p>Read-only transactional for the same reason as
     * {@link #canPackageAction}: it is invoked from {@code @PreAuthorize} and
     * reads through session-backed ports.</p>
     */
    @Transactional(readOnly = true)
    public boolean canTeamThread(String idOrSlug, UUID packageId) {
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || packageId == null) return false;
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        UUID organizationId = tenantContext.getOrganizationId();
        if (!membershipService.isMember(userId, organizationId)) return false;
        if (eventRepository.findByIdAndOrganizationId(eventId, organizationId).isEmpty()) {
            return false;
        }
        return coordinationCommercialPort
            .findPackageByIdAndEventId(packageId, eventId)
            .map(ignored -> coordinationCommercialPort
                .findActivePackageTeam(packageId).stream()
                .filter(member -> member.getTeamMemberId() != null)
                .anyMatch(member -> teamMemberRepository
                    .findById(member.getTeamMemberId())
                    .map(teamMember -> userId.equals(teamMember.getUserId()))
                    .orElse(false)))
            .orElse(false);
    }

    /** Lets a Package Lead submit planning work, while later delivery stages stay governed. */
    @Transactional(readOnly = true)
    public boolean canTransitionPackage(
        String idOrSlug,
        UUID packageId,
        org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus target
    ) {
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || packageId == null || target == null) return false;
        var deliveryPackage = coordinationCommercialPort
            .findPackageByIdAndEventId(packageId, eventId)
            .orElse(null);
        if (deliveryPackage == null) return false;
        if (target == org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus.DRAFT) {
            if (deliveryPackage.getLifecycleStatus()
                == org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus.READY) {
                return canEventAction(
                        idOrSlug,
                        EventAuthorizationAction.GOVERN_COORDINATION.name())
                    || canPackageAction(
                        idOrSlug,
                        packageId,
                        EventAuthorizationAction.SUBMIT_PACKAGE_FOR_REVIEW.name());
            }
            return canEventAction(
                idOrSlug,
                EventAuthorizationAction.GOVERN_COORDINATION.name());
        }
        if (target == org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus.PLANNED) {
            if (deliveryPackage.getLifecycleStatus()
                == org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus.READY) {
                return false;
            }
            if (deliveryPackage.getLifecycleStatus()
                == org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus.CANCELLED) {
                return canEventAction(
                    idOrSlug,
                    EventAuthorizationAction.GOVERN_COORDINATION.name());
            }
            return canPackageAction(
                idOrSlug,
                packageId,
                EventAuthorizationAction.SUBMIT_PACKAGE_FOR_REVIEW.name());
        }
        if (target == org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus.READY) {
            return canEventAction(idOrSlug, EventAuthorizationAction.CONFIRM_PACKAGE_PLAN.name());
        }
        return canEventAction(idOrSlug, EventAuthorizationAction.GOVERN_COORDINATION.name());
    }

    /**
     * Allows package managers to manage service handoffs only when both ends
     * belong to their package. Cross-package handoffs remain event-governed.
     */
    @Transactional(readOnly = true)
    public boolean canManageServiceDependency(
        String idOrSlug,
        UUID predecessorServiceId,
        UUID successorServiceId
    ) {
        if (canEventAction(idOrSlug, EventAuthorizationAction.MANAGE_DEPENDENCIES.name())) {
            return true;
        }
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || predecessorServiceId == null || successorServiceId == null) {
            return false;
        }
        var predecessor = coordinationCommercialPort
            .findEngagementByIdAndEventId(predecessorServiceId, eventId)
            .orElse(null);
        var successor = coordinationCommercialPort
            .findEngagementByIdAndEventId(successorServiceId, eventId)
            .orElse(null);
        if (predecessor == null || successor == null
            || !predecessor.getDeliveryPackageId().equals(successor.getDeliveryPackageId())) {
            return false;
        }
        var deliveryPackage = coordinationCommercialPort
            .findPackageByIdAndEventId(predecessor.getDeliveryPackageId(), eventId)
            .orElse(null);
        if (deliveryPackage == null
            || deliveryPackage.getLifecycleStatus().releasesAssignedWork()) {
            return false;
        }
        return canPackageAction(
            idOrSlug,
            predecessor.getDeliveryPackageId(),
            EventAuthorizationAction.MANAGE_ASSIGNED_PACKAGE.name());
    }

    /** Resolves a handoff before granting package-scoped status changes. */
    @Transactional(readOnly = true)
    public boolean canManageServiceDependency(String idOrSlug, UUID dependencyId) {
        if (canEventAction(idOrSlug, EventAuthorizationAction.MANAGE_DEPENDENCIES.name())) {
            return true;
        }
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || dependencyId == null) return false;
        var dependency = coordinationCommercialPort
            .findServiceDependencyByIdAndEventId(dependencyId, eventId)
            .orElse(null);
        return dependency != null && canManageServiceDependency(
            idOrSlug,
            dependency.getPredecessorServiceId(),
            dependency.getSuccessorServiceId());
    }

    /**
     * Package owners may assign only the handoff owned by their package;
     * event dependency managers retain authority across the full graph.
     */
    @Transactional(readOnly = true)
    public boolean canAssignPackageDependencyOwner(
        String idOrSlug,
        UUID packageId,
        UUID dependencyId
    ) {
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || packageId == null || dependencyId == null) return false;
        var dependency = coordinationCommercialPort
            .findDependencyByIdAndEventId(dependencyId, eventId)
            .orElse(null);
        if (dependency == null || !packageId.equals(dependency.getPredecessorPackageId())) {
            return false;
        }
        var sourcePackage = coordinationCommercialPort
            .findPackageByIdAndEventId(packageId, eventId)
            .orElse(null);
        if (sourcePackage == null
            || sourcePackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED
            || sourcePackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED) {
            return false;
        }
        return canEventAction(
            idOrSlug,
            EventAuthorizationAction.MANAGE_DEPENDENCIES.name())
            || canPackageAction(
                idOrSlug,
                packageId,
                EventAuthorizationAction.MANAGE_ASSIGNED_PACKAGE.name());
    }

    /** Allows submission only to the signed-in active package member who owns the output. */
    @Transactional(readOnly = true)
    public boolean ownsDeliverable(
        String idOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        UUID eventId = resolveEventId(idOrSlug);
        UUID userId = tenantContext.getUserId();
        if (eventId == null || packageId == null || deliverableId == null || userId == null
            || !can(eventId, EventPermission.READ.name())) return false;
        if (coordinationCommercialPort.findPackageByIdAndEventId(packageId, eventId).isEmpty()) {
            return false;
        }
        return coordinationCommercialPort
            .findDeliverableByIdAndPackageId(deliverableId, packageId)
            .filter(deliverable -> deliverable.getOwnerPackageMemberId() != null)
            .flatMap(deliverable -> coordinationCommercialPort.findActivePackageTeamMember(
                packageId,
                deliverable.getOwnerPackageMemberId()
            ))
            .filter(member -> member.getTeamMemberId() != null)
            .flatMap(member -> teamMemberRepository.findById(member.getTeamMemberId()))
            .map(member -> userId.equals(member.getUserId()))
            .orElse(false);
    }

    /** Allows definition edits only to delivery managers who are not the output owner. */
    @Transactional(readOnly = true)
    public boolean canEditDeliverable(
        String idOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        return canPackageAction(
                idOrSlug, packageId,
                EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY.name())
            && !ownsDeliverable(idOrSlug, packageId, deliverableId);
    }

    /** Checks whether the caller governs the whole event-level capability. */
    private boolean hasPortfolioAuthority(
        UUID eventId,
        EventAuthorizationAction action
    ) {
        EventRole role = roleOf(eventId, tenantContext.getUserId());
        if (role == EventRole.LEAD_PLANNER) return true;
        return role == EventRole.DELIVERY_LEAD
            && (action == EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY
                || action == EventAuthorizationAction.MANAGE_PACKAGE_TEAM);
    }

    /** Resolves either an event UUID or an organization-scoped event slug. */
    private UUID resolveEventId(String idOrSlug) {
        if (idOrSlug == null || tenantContext.getOrganizationId() == null) return null;
        try {
            UUID eventId = UUID.fromString(idOrSlug);
            return eventRepository.existsByIdAndOrganizationId(
                eventId, tenantContext.getOrganizationId()) ? eventId : null;
        } catch (IllegalArgumentException exception) {
            var exactMatch = eventRepository
                .findBySlugAndOrganizationId(idOrSlug, tenantContext.getOrganizationId())
                .map(event -> event.getId())
                .orElse(null);
            if (exactMatch != null) return exactMatch;
            Matcher suffixMatcher = SLUG_ID_SUFFIX_PATTERN.matcher(idOrSlug);
            if (!suffixMatcher.matches()) return null;
            return eventRepository.findByIdPrefixAndOrganizationId(
                suffixMatcher.group(1).toLowerCase(),
                tenantContext.getOrganizationId()
            ).map(Event::getId).orElse(null);
        }
    }

    /** Checks permission via a plan ID — resolves the event ID from the plan. */
    public boolean canByPlan(UUID planId, String permission) {
        return canByPlanAction(planId, legacyAction(permission));
    }

    /** Translates pre-kernel permission names for controllers not yet renamed. */
    private String legacyAction(String permission) {
        return switch (permission) {
            case "READ" -> EventAuthorizationAction.VIEW_EVENT.name();
            case "EDIT_PLAN" -> EventAuthorizationAction.EDIT_CONCEPT.name();
            case "APPROVE_PLAN" -> EventAuthorizationAction.APPROVE_PLAN.name();
            case "COMMENT" -> EventAuthorizationAction.COMMENT.name();
            case "MANAGE_TEAM" -> EventAuthorizationAction.MANAGE_TEAM.name();
            default -> permission;
        };
    }

    /** Applies the lifecycle policy when a controller is keyed by plan ID. */
    public boolean canByPlanAction(UUID planId, String action) {
        return planRepository.findById(planId)
            .map(plan -> plan.getEventId() != null
                && canEventAction(plan.getEventId().toString(), action))
            .orElse(false);
    }

    /** Checks permission via a service requirement ID — resolves the plan from the service. */
    public boolean canByServiceRequirementId(UUID serviceId, String permission) {
        return serviceRequirementPort.findServiceRequirementById(serviceId)
            .map(sr -> sr.getPlanId() != null && canByPlan(sr.getPlanId(), permission))
            .orElse(false);
    }

    /** Applies package-style ownership rules to a legacy service requirement. */
    public boolean canServiceAction(UUID serviceId, String action) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        return serviceRequirementPort.findServiceRequirementById(serviceId)
            .map(service -> {
                UUID eventId = planRepository.findById(service.getPlanId())
                    .map(plan -> plan.getEventId()).orElse(null);
                if (eventId == null || !can(eventId, EventPermission.READ.name())) return false;
                EventAuthorizationAction requested;
                try {
                    requested = EventAuthorizationAction.valueOf(action);
                } catch (IllegalArgumentException exception) {
                    return false;
                }
                if (hasPortfolioAuthority(eventId, requested)) return true;
                if (requested != EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY
                    && requested != EventAuthorizationAction.ACCEPT_PACKAGE_OUTPUT) return false;
                return service.getAssignedTeamMemberId() != null
                    && teamMemberRepository.findById(service.getAssignedTeamMemberId())
                        .map(member -> userId.equals(member.getUserId()))
                        .orElse(false);
            })
            .orElse(false);
    }

    /**
     * Applies package ownership rules to an RFP and all of its mutations.
     *
     * <p>Read-only transactional for the same reason as
     * {@link #canPackageAction}: it is invoked from {@code @PreAuthorize} and
     * reads the RFP through a raw-EntityManager port that needs a session, then
     * evaluates the RFP's own service-sourcing assignment.</p>
     */
    @Transactional(readOnly = true)
    public boolean canRfpAction(String idOrSlug, UUID rfpId) {
        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || rfpId == null) return false;
        return procurementPort.findRfpByIdAndEventId(rfpId, eventId)
            .map(rfp -> canSourceService(
                eventId.toString(), rfp.getDeliveryPackageId(),
                rfp.getServiceEngagementId()))
            .orElse(false);
    }

    /** Financial award authority belongs to the event's Lead Planner. */
    @Transactional(readOnly = true)
    public boolean canApproveSupplierAward(String idOrSlug, UUID rfpId) {
        UUID eventId = resolveEventId(idOrSlug);
        UUID userId = tenantContext.getUserId();
        if (eventId == null || rfpId == null || userId == null
            || !can(eventId, EventPermission.READ.name())) return false;
        return procurementPort.findRfpByIdAndEventId(rfpId, eventId).isPresent()
            && roleOf(eventId, userId) == EventRole.LEAD_PLANNER;
    }

    /** Direct booking commitment approval is reserved for the event Lead Planner. */
    @Transactional(readOnly = true)
    public boolean canApproveDirectBooking(String idOrSlug, UUID packageId, UUID engagementId) {
        UUID eventId = resolveEventId(idOrSlug);
        UUID userId = tenantContext.getUserId();
        if (eventId == null || packageId == null || engagementId == null || userId == null
            || !can(eventId, EventPermission.READ.name())
            || roleOf(eventId, userId) != EventRole.LEAD_PLANNER) return false;
        return coordinationCommercialPort.findPackageByIdAndEventId(packageId, eventId).isPresent()
            && coordinationCommercialPort.findEngagementByIdAndPackageId(engagementId, packageId).isPresent();
    }

    /**
     * Limits sourcing to the Lead Planner, the Package Lead, or the internal
     * coordinator explicitly assigned to this provider service. A package-team
     * role alone never grants access to a colleague's supplier work.
     */
    @Transactional(readOnly = true)
    public boolean canSourceService(
        String idOrSlug,
        UUID packageId,
        UUID engagementId
    ) {
        UUID eventId = resolveEventId(idOrSlug);
        UUID userId = tenantContext.getUserId();
        if (eventId == null || packageId == null || engagementId == null || userId == null
            || !can(eventId, EventPermission.READ.name())) return false;
        if (coordinationCommercialPort.findPackageByIdAndEventId(packageId, eventId).isEmpty()
            || coordinationCommercialPort.findEngagementByIdAndPackageId(engagementId, packageId).isEmpty()) {
            return false;
        }
        if (membershipService.hasClaim(
            userId, tenantContext.getOrganizationId(),
            OrgClaims.OrgClaim.EVENTS_MANAGE_ALL
        )) return true;
        if (roleOf(eventId, userId) == EventRole.LEAD_PLANNER) return true;
        if (customRoleService.grants(
            eventId, userId, EventAuthorizationAction.MANAGE_SERVICE_SOURCING,
            packageId, engagementId)) return true;
        var engagement = coordinationCommercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElse(null);
        if (engagement == null) return false;
        var packageMember = coordinationCommercialPort.findActivePackageTeam(packageId).stream()
            .filter(member -> member.getTeamMemberId() != null)
            .filter(member -> teamMemberRepository.findById(member.getTeamMemberId())
                .map(teamMember -> userId.equals(teamMember.getUserId()))
                .orElse(false))
            .findFirst()
            .orElse(null);
        if (packageMember == null) return false;
        return packageMember.getRole() == PackageTeamRole.ACCOUNTABLE
            || packageMember.getId().equals(engagement.getCoordinatorPackageMemberId());
    }

    /**
     * A task is a delivery artifact, so it may be updated by anyone who
     * governs delivery (Lead Planner, Delivery Lead) or by its own assignee —
     * completing the work assigned to you must not require any governing role.
     *
     * <p>The governing check is MANAGE_ASSIGNED_DELIVERY, which
     * {@link #grantsEventAction} grants to exactly the Lead Planner and the
     * Delivery Lead. It deliberately does <em>not</em> require EDIT_CONCEPT:
     * updating delivery work is not concept editing, and a Delivery Lead
     * governs delivery without holding concept-editing rights.
     *
     * <p>Read-only transactional for the same reason as
     * {@link #canRfpAction}: it is invoked from {@code @PreAuthorize} SpEL
     * (before the controller opens its own transaction, with open-in-view
     * disabled), reads the task through a session-backed port, and then
     * self-invokes {@link #canPackageAction} for a package member acting on a
     * teammate's task. Because that nested call is a self-invocation it bypasses
     * the proxy, so {@code canPackageAction}'s own {@code @Transactional} does
     * <em>not</em> apply; without a transaction opened here its
     * raw-EntityManager package/team lookups would run with no session and throw
     * (surfacing as an opaque 500 instead of a clean allow/deny). Opening the
     * transaction on this method gives the whole evaluation — including the
     * nested lookup — one session.
     */
    @Transactional(readOnly = true)
    public boolean canUpdateTask(String idOrSlug, UUID taskId) {
        UUID userId = tenantContext.getUserId();
        UUID eventId = resolveEventId(idOrSlug);
        if (userId == null || eventId == null || taskId == null) return false;
        if (!canByEventIdOrSlug(idOrSlug, EventPermission.READ.name())) return false;

        return taskPort
            .findByIdAndOrganizationId(taskId, tenantContext.getOrganizationId())
            .map(item -> {
                if (!eventId.equals(item.getEventId())) return false;
                if ("DELIVERY_PACKAGE_TASK".equals(item.getContextType())) {
                    if (item.getParentContextId() == null) return false;
                    var deliveryPackage = coordinationCommercialPort
                        .findPackageByIdAndEventId(item.getParentContextId(), eventId)
                        .orElse(null);
                    if (deliveryPackage == null) return false;
                    if (!deliveryPackage.getLifecycleStatus().releasesAssignedWork()) {
                        return canEventAction(
                            idOrSlug,
                            EventAuthorizationAction.GOVERN_COORDINATION.name()
                        ) || canPackageAction(
                            eventId.toString(),
                            item.getParentContextId(),
                            EventAuthorizationAction.SUBMIT_PACKAGE_FOR_REVIEW.name()
                        );
                    }
                }
                if (canEventAction(
                    idOrSlug,
                    EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY.name())) return true;
                if (userId.equals(item.getAssignedTo())) {
                    if (!"DELIVERY_PACKAGE_TASK".equals(item.getContextType())) return true;
                    if (item.getAssignedPackageMemberId() != null
                        && coordinationCommercialPort.findActivePackageTeamMember(
                            item.getParentContextId(), item.getAssignedPackageMemberId())
                            .filter(member -> member.getTeamMemberId() != null)
                            .flatMap(member -> teamMemberRepository.findById(member.getTeamMemberId()))
                            .map(member -> userId.equals(member.getUserId()))
                            .orElse(false)) return true;
                }
                if (!"DELIVERY_PACKAGE_TASK".equals(item.getContextType())
                    || item.getParentContextId() == null) return false;
                return canPackageAction(
                    eventId.toString(),
                    item.getParentContextId(),
                    EventAuthorizationAction.MANAGE_ASSIGNED_PACKAGE.name()
                ) || canPackageAction(
                    eventId.toString(),
                    item.getParentContextId(),
                    EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY.name()
                );
            })
            .orElse(false);
    }

    public boolean canResolvePlanningIssue(String idOrSlug, UUID issueId) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        if (canByEventIdOrSlug(idOrSlug, EventPermission.EDIT_PLAN.name())) return true;

        UUID eventId = resolveEventId(idOrSlug);
        if (eventId == null || !can(eventId, EventPermission.COMMENT.name())) return false;

        UUID resolvedEventId = eventId;
        return planningIssueRepository.findIssueById(issueId)
            .map(issue ->
                issue.getEventId().equals(resolvedEventId)
                    && userId.equals(issue.getAssignedTo())
            )
            .orElse(false);
    }

    /** A concept review may only be decided by its assigned, active event member. */
    public boolean canDecideConceptReview(UUID reviewId) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        return conceptInternalReviewRepository.findById(reviewId)
            .map(review -> userId.equals(review.getReviewerId())
                && can(review.getEventId(), EventPermission.READ.name()))
            .orElse(false);
    }

    /** The caller's event role, or null when they hold no team row (e.g. an org admin). */
    public EventRole roleOf(UUID eventId, UUID userId) {
        if (userId == null) return null;
        return teamMemberRepository.findByUserIdAndEventId(userId, eventId)
            .map(EventTeamMember::getEventRole)
            .orElse(null);
    }

    /**
     * The caller's effective event permissions — for the frontend to gate UI.
     * events.manage_all (org admins) yields every permission even without a
     * team row; a non-member of the org yields none.
     */
    public Set<EventPermission> permissionsOf(UUID eventId, UUID userId) {
        if (userId == null) return Set.of();
        UUID organizationId = tenantContext.getOrganizationId();
        if (organizationId == null
            || !eventRepository.existsByIdAndOrganizationId(eventId, organizationId)
            || !membershipService.isMember(userId, organizationId)) return Set.of();
        if (membershipService.hasClaim(userId, organizationId, OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) {
            return EnumSet.allOf(EventPermission.class);
        }
        EventRole role = roleOf(eventId, userId);
        return role == null ? Set.of() : permissionsFor(role);
    }

    /** Event-wide capabilities for display decisions; scoped grants stay on their records. */
    public Set<EventAuthorizationAction> eventActionsOf(UUID eventId, UUID userId) {
        Set<EventAuthorizationAction> result = EnumSet.noneOf(EventAuthorizationAction.class);
        if (userId == null || eventId == null
            || !eventRepository.existsByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            || !membershipService.isMember(userId, tenantContext.getOrganizationId())) return result;
        if (membershipService.hasClaim(userId, tenantContext.getOrganizationId(),
            OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) return EnumSet.allOf(EventAuthorizationAction.class);
        EventRole role = roleOf(eventId, userId);
        if (role == null) return result;
        for (EventAuthorizationAction action : EventAuthorizationAction.values()) {
            if (grantsEventAction(role, action)) result.add(action);
        }
        result.addAll(customRoleService.eventGrants(eventId, userId));
        return result;
    }

    public Map<UUID, Set<EventAuthorizationAction>> scopedActionsOf(
        UUID eventId, UUID userId, EventRoleScope scope) {
        UUID organizationId = tenantContext.getOrganizationId();
        if (eventId == null || userId == null || organizationId == null
            || !eventRepository.existsByIdAndOrganizationId(eventId, organizationId)
            || !membershipService.isMember(userId, organizationId)
            || roleOf(eventId, userId) == null) return Map.of();
        return customRoleService.scopedGrants(eventId, userId, scope);
    }

    /** Resolves list-row permissions in one team lookup instead of one query per event. */
    @Transactional(readOnly = true)
    public Map<UUID, Set<EventPermission>> permissionsForEvents(
            Collection<UUID> eventIds, UUID userId) {
        if (userId == null || eventIds.isEmpty()) return Map.of();
        UUID organizationId = tenantContext.getOrganizationId();
        if (!membershipService.isMember(userId, organizationId)) return Map.of();

        Map<UUID, Set<EventPermission>> result = new HashMap<>();
        if (membershipService.hasClaim(userId, organizationId,
                OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) {
            eventIds.forEach(id -> result.put(id, EnumSet.allOf(EventPermission.class)));
            return result;
        }
        teamMemberRepository.findByUserIdAndEventIdIn(userId, eventIds).forEach(member -> {
            if (member.getEventRole() != null) {
                result.put(member.getEventId(), permissionsFor(member.getEventRole()));
            }
        });
        return result;
    }

    private static boolean roleGrants(EventRole role, EventPermission permission) {
        return permissionsFor(role).contains(permission);
    }

    private static Set<EventPermission> permissionsFor(EventRole role) {
        return switch (role) {
            case LEAD_PLANNER -> EnumSet.of(
                EventPermission.APPROVE_PLAN,
                EventPermission.MANAGE_TEAM,
                EventPermission.EDIT_PLAN,
                EventPermission.POST_TO_FEED,
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case DELIVERY_LEAD -> EnumSet.of(
                EventPermission.POST_TO_FEED,
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case COLLABORATOR -> EnumSet.of(
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case REVIEWER -> EnumSet.of(
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case OBSERVER -> EnumSet.of(
                EventPermission.READ
            );
        };
    }
}
