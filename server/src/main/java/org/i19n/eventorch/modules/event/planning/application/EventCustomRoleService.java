package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventAuthorizationAction;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRoleScope;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRole;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRoleAssignment;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventRoleChangeAudit;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventCustomRoleAssignmentRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventCustomRoleRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRoleChangeAuditRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.Map;
import java.util.HashMap;
import java.util.HashSet;
import java.util.UUID;

/** Event-owned permission profiles and their record-scoped assignments. */
@Service
@RequiredArgsConstructor
public class EventCustomRoleService {

    private static final Set<String> RESERVED_NAMES = Set.of(
        "lead planner", "package lead", "service lead", "collaborator",
        "reviewer", "observer", "delivery lead"
    );
    private static final Set<EventAuthorizationAction> EVENT_GRANTS = EnumSet.of(
        EventAuthorizationAction.VIEW_CONTROL_CENTRE,
        EventAuthorizationAction.MANAGE_DEPENDENCIES,
        EventAuthorizationAction.MANAGE_PACKAGE_TEAM,
        EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY,
        EventAuthorizationAction.MANAGE_SERVICE_SOURCING,
        EventAuthorizationAction.MANAGE_RISKS,
        EventAuthorizationAction.COMMENT,
        EventAuthorizationAction.POST_TO_FEED
    );
    private static final Set<EventAuthorizationAction> PACKAGE_GRANTS = EnumSet.of(
        EventAuthorizationAction.MANAGE_PACKAGE_TEAM,
        EventAuthorizationAction.MANAGE_ASSIGNED_PACKAGE,
        EventAuthorizationAction.MANAGE_ASSIGNED_DELIVERY,
        EventAuthorizationAction.MANAGE_SERVICE_SOURCING,
        EventAuthorizationAction.ACCEPT_PACKAGE_OUTPUT,
        EventAuthorizationAction.POST_TO_FEED
    );
    private static final Set<EventAuthorizationAction> SERVICE_GRANTS = EnumSet.of(
        EventAuthorizationAction.MANAGE_SERVICE_SOURCING
    );

    private final TenantContext tenantContext;
    private final MembershipService membershipService;
    private final EventRepository eventRepository;
    private final EventTeamMemberRepository memberRepository;
    private final CoordinationCommercialPort coordinationPort;
    private final EventCustomRoleRepository roleRepository;
    private final EventCustomRoleAssignmentRepository assignmentRepository;
    private final EventRoleChangeAuditRepository auditRepository;

    public static Set<EventAuthorizationAction> allowedGrants(EventRoleScope scope) {
        return switch (scope) {
            case EVENT -> EnumSet.copyOf(EVENT_GRANTS);
            case PACKAGE -> EnumSet.copyOf(PACKAGE_GRANTS);
            case SERVICE -> EnumSet.copyOf(SERVICE_GRANTS);
        };
    }

    @Transactional(readOnly = true)
    public List<EventCustomRole> list(UUID eventId) {
        requireEvent(eventId);
        return roleRepository.findByEventIdAndActiveTrueOrderByNameAsc(eventId);
    }

    @Transactional(readOnly = true)
    public List<EventCustomRoleAssignment> assignments(UUID eventId) {
        requireEvent(eventId);
        return assignmentRepository.findByEventIdOrderByCreatedAtAsc(eventId);
    }

    @Transactional(readOnly = true)
    public boolean grants(UUID eventId, UUID userId, EventAuthorizationAction action,
                          UUID packageId, UUID serviceId) {
        if (eventId == null || userId == null || action == null) return false;
        String capability = action.name();
        return assignmentRepository.hasGrant(eventId, userId, EventRoleScope.EVENT.name(), null, capability)
            || (packageId != null && assignmentRepository.hasGrant(
                eventId, userId, EventRoleScope.PACKAGE.name(), packageId, capability))
            || (serviceId != null && assignmentRepository.hasGrant(
                eventId, userId, EventRoleScope.SERVICE.name(), serviceId, capability));
    }

    @Transactional(readOnly = true)
    public Set<EventAuthorizationAction> eventGrants(UUID eventId, UUID userId) {
        Set<EventAuthorizationAction> result = EnumSet.noneOf(EventAuthorizationAction.class);
        if (eventId == null || userId == null) return result;
        assignmentRepository.eventGrants(eventId, userId).stream()
            .map(EventAuthorizationAction::valueOf)
            .forEach(result::add);
        return result;
    }

    /** Effective grants keyed by the exact package or service named in each assignment. */
    @Transactional(readOnly = true)
    public Map<UUID, Set<EventAuthorizationAction>> scopedGrants(
        UUID eventId, UUID userId, EventRoleScope scope) {
        if (eventId == null || userId == null || scope == EventRoleScope.EVENT) return Map.of();
        var member = memberRepository.findByUserIdAndEventId(userId, eventId).orElse(null);
        if (member == null) return Map.of();
        Map<UUID, Set<EventAuthorizationAction>> result = new HashMap<>();
        for (var assignment : assignmentRepository.findByEventIdAndTeamMemberId(eventId, member.getId())) {
            if (assignment.getResourceId() == null) continue;
            var role = roleRepository.findByIdAndEventIdAndActiveTrue(assignment.getRoleId(), eventId).orElse(null);
            if (role == null || role.getScope() != scope) continue;
            result.computeIfAbsent(assignment.getResourceId(), ignored -> new HashSet<>())
                .addAll(role.getPermissions());
        }
        return result;
    }

    @Transactional
    public EventCustomRole create(UUID eventId, String name, String description,
                                  EventRoleScope scope, Set<EventAuthorizationAction> permissions) {
        requireEvent(eventId);
        String normalized = validateName(eventId, name, null);
        Set<EventAuthorizationAction> grants = validateGrants(scope, permissions);
        EventCustomRole role = new EventCustomRole();
        role.setEventId(eventId);
        role.setName(normalized);
        role.setDescription(description == null ? null : description.trim());
        role.setScope(scope);
        role.setPermissions(grants);
        role = roleRepository.saveAndFlush(role);
        audit(eventId, role, null, null, "ROLE_CREATED");
        return role;
    }

    @Transactional
    public EventCustomRole update(UUID eventId, UUID roleId, long expectedVersion,
                                  String name, String description,
                                  Set<EventAuthorizationAction> permissions) {
        requireEvent(eventId);
        EventCustomRole role = requireRole(eventId, roleId);
        if (role.getVersion() != expectedVersion) {
            throw new IllegalStateException("This role changed. Reload it before saving your changes.");
        }
        role.setName(validateName(eventId, name, roleId));
        role.setDescription(description == null ? null : description.trim());
        role.setPermissions(validateGrants(role.getScope(), permissions));
        role = roleRepository.saveAndFlush(role);
        audit(eventId, role, null, null, "ROLE_UPDATED");
        return role;
    }

    @Transactional
    public void archive(UUID eventId, UUID roleId) {
        requireEvent(eventId);
        EventCustomRole role = requireRole(eventId, roleId);
        if (!assignmentRepository.findByRoleId(roleId).isEmpty()) {
            throw new IllegalStateException("Remove this role's assignments before archiving it.");
        }
        role.setActive(false);
        roleRepository.save(role);
        audit(eventId, role, null, null, "ROLE_ARCHIVED");
    }

    @Transactional
    public EventCustomRoleAssignment assign(UUID eventId, UUID roleId,
                                            UUID teamMemberId, UUID resourceId) {
        requireEvent(eventId);
        EventCustomRole role = requireRole(eventId, roleId);
        var member = memberRepository.findByIdAndEventId(teamMemberId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Choose a member of this event."));
        if (member.getUserId() == null || !membershipService.isMember(
            member.getUserId(), tenantContext.getOrganizationId())) {
            throw new IllegalArgumentException("This person needs an active organization membership.");
        }
        validateResource(eventId, role.getScope(), resourceId);
        var existing = assignmentRepository.findByEventIdAndTeamMemberId(eventId, teamMemberId)
            .stream()
            .filter(item -> item.getRoleId().equals(roleId)
                && java.util.Objects.equals(item.getResourceId(), resourceId))
            .findFirst();
        if (existing.isPresent()) return existing.get();
        EventCustomRoleAssignment assignment = new EventCustomRoleAssignment();
        assignment.setEventId(eventId);
        assignment.setRoleId(roleId);
        assignment.setTeamMemberId(teamMemberId);
        assignment.setResourceId(resourceId);
        assignment = assignmentRepository.save(assignment);
        audit(eventId, role, teamMemberId, resourceId, "ROLE_ASSIGNED");
        return assignment;
    }

    @Transactional
    public void unassign(UUID eventId, UUID assignmentId) {
        requireEvent(eventId);
        EventCustomRoleAssignment assignment = assignmentRepository
            .findByIdAndEventId(assignmentId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Role assignment not found."));
        EventCustomRole role = requireRole(eventId, assignment.getRoleId());
        audit(eventId, role, assignment.getTeamMemberId(), assignment.getResourceId(), "ROLE_REMOVED");
        assignmentRepository.delete(assignment);
    }

    private void requireEvent(UUID eventId) {
        if (eventId == null || tenantContext.getOrganizationId() == null
            || !eventRepository.existsByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())) {
            throw new IllegalArgumentException("Event not found in this organization.");
        }
    }

    private EventCustomRole requireRole(UUID eventId, UUID roleId) {
        return roleRepository.findByIdAndEventIdAndActiveTrue(roleId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Role not found for this event."));
    }

    private String validateName(UUID eventId, String name, UUID currentRoleId) {
        String normalized = name == null ? "" : name.trim().replaceAll("\\s+", " ");
        if (normalized.length() < 2 || normalized.length() > 80) {
            throw new IllegalArgumentException("Role name must be between 2 and 80 characters.");
        }
        if (RESERVED_NAMES.contains(normalized.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Choose a name distinct from a standard event role.");
        }
        boolean duplicate = roleRepository.findByEventIdAndActiveTrueOrderByNameAsc(eventId)
            .stream().anyMatch(role -> !role.getId().equals(currentRoleId)
                && role.getName().equalsIgnoreCase(normalized));
        if (duplicate) throw new IllegalArgumentException("A role with this name already exists for the event.");
        return normalized;
    }

    private Set<EventAuthorizationAction> validateGrants(
        EventRoleScope scope, Set<EventAuthorizationAction> permissions) {
        if (scope == null || permissions == null || permissions.isEmpty()) {
            throw new IllegalArgumentException("Choose a scope and at least one permission.");
        }
        if (!allowedGrants(scope).containsAll(permissions)) {
            throw new IllegalArgumentException("This permission cannot be granted at the chosen scope.");
        }
        return EnumSet.copyOf(permissions);
    }

    private void validateResource(UUID eventId, EventRoleScope scope, UUID resourceId) {
        boolean valid = switch (scope) {
            case EVENT -> resourceId == null;
            case PACKAGE -> resourceId != null
                && coordinationPort.findPackageByIdAndEventId(resourceId, eventId).isPresent();
            case SERVICE -> resourceId != null
                && coordinationPort.findEngagementByIdAndEventId(resourceId, eventId).isPresent();
        };
        if (!valid) throw new IllegalArgumentException("Choose a record in this event for the role scope.");
    }

    private void audit(UUID eventId, EventCustomRole role, UUID teamMemberId,
                       UUID resourceId, String action) {
        EventRoleChangeAudit audit = new EventRoleChangeAudit();
        audit.setEventId(eventId);
        audit.setActorUserId(tenantContext.getUserId());
        audit.setRoleId(role.getId());
        audit.setTeamMemberId(teamMemberId);
        audit.setResourceId(resourceId);
        audit.setAction(action);
        audit.setPermissionSnapshot(role.getPermissions().stream()
            .map(Enum::name).sorted(Comparator.naturalOrder())
            .reduce((left, right) -> left + "," + right).orElse(""));
        auditRepository.save(audit);
    }
}
