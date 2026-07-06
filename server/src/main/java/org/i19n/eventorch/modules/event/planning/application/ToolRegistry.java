package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Stateless catalog of all planner tools. Pure computation — no repository injection.
 * Each tool maps to a capability bucket and declares which EventRoles may access it.
 */
@Component
public class ToolRegistry {

    // ── Tool ID constants ────────────────────────────────────────────────────
    public static final String BRIEF_BUILDER        = "BRIEF_BUILDER";
    public static final String EVENT_CANVAS         = "EVENT_CANVAS";
    public static final String PROGRAMME_BUILDER    = "PROGRAMME_BUILDER";
    public static final String RUN_OF_SHOW          = "RUN_OF_SHOW";
    public static final String VENUE_SOURCING       = "VENUE_SOURCING";
    public static final String PRODUCTION_CHECKLIST = "PRODUCTION_CHECKLIST";
    public static final String GUEST_LIST           = "GUEST_LIST";
    public static final String RSVP_TRACKER         = "RSVP_TRACKER";
    public static final String TRAVEL_PLANNER       = "TRAVEL_PLANNER";
    public static final String ACCOMMODATION_MANAGER = "ACCOMMODATION_MANAGER";
    public static final String COMMS_PLANNER        = "COMMS_PLANNER";
    public static final String SOCIAL_TRACKER       = "SOCIAL_TRACKER";
    public static final String BUDGET_BUILDER       = "BUDGET_BUILDER";
    public static final String RFP_BUILDER          = "RFP_BUILDER";
    public static final String RISK_REGISTER        = "RISK_REGISTER";
    public static final String COMPLIANCE_TRACKER   = "COMPLIANCE_TRACKER";
    public static final String TEAM_MANAGER         = "TEAM_MANAGER";
    public static final String TASK_BOARD           = "TASK_BOARD";

    public record ToolDefinition(
        String toolId,
        String displayName,
        String description,
        EventCapability capability,
        Set<EventRole> allowedRoles,
        String dataRootEntity
    ) {}

    private final Map<String, ToolDefinition> registry;

    public ToolRegistry() {
        registry = new LinkedHashMap<>();
        register(BRIEF_BUILDER,        "Brief Builder",          "Capture and manage event briefs",
            EventCapability.EVENT_DEFINITION, roles(EventRole.LEAD_PLANNER), "BriefDocument");
        register(EVENT_CANVAS,         "Event Canvas",           "Define event purpose, audience and goals",
            EventCapability.EVENT_DEFINITION, roles(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD), null);
        register(PROGRAMME_BUILDER,    "Programme Builder",      "Build and sequence the event programme",
            EventCapability.PROGRAMME_AND_EXPERIENCE, roles(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD), null);
        register(RUN_OF_SHOW,          "Run of Show",            "Minute-by-minute event schedule",
            EventCapability.PROGRAMME_AND_EXPERIENCE, allPlanningRoles(), null);
        register(VENUE_SOURCING,       "Venue Sourcing",         "Source and evaluate venue options",
            EventCapability.VENUE_AND_PRODUCTION, roles(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD), null);
        register(PRODUCTION_CHECKLIST, "Production Checklist",   "Track AV, staging and production tasks",
            EventCapability.VENUE_AND_PRODUCTION, allPlanningRoles(), "ServiceTask");
        register(GUEST_LIST,           "Guest List",             "Manage attendees and invitations",
            EventCapability.GUEST_MANAGEMENT, allPlanningRoles(), null);
        register(RSVP_TRACKER,         "RSVP Tracker",           "Track responses and attendance confirmations",
            EventCapability.GUEST_MANAGEMENT, allPlanningRoles(), null);
        register(TRAVEL_PLANNER,       "Travel Planner",         "Manage transport and logistics",
            EventCapability.HOSPITALITY_AND_TRAVEL, allPlanningRoles(), null);
        register(ACCOMMODATION_MANAGER,"Accommodation Manager",  "Coordinate hotel blocks and room allocations",
            EventCapability.HOSPITALITY_AND_TRAVEL, allPlanningRoles(), null);
        register(COMMS_PLANNER,        "Comms Planner",          "Plan and schedule event communications",
            EventCapability.MARKETING_AND_COMMS, roles(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD), null);
        register(SOCIAL_TRACKER,       "Social Media Tracker",   "Track social content and posting schedule",
            EventCapability.MARKETING_AND_COMMS, allPlanningRoles(), null);
        register(BUDGET_BUILDER,       "Budget Builder",         "Build and manage the event budget",
            EventCapability.COMMERCIAL_AND_PROCUREMENT, roles(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD), "EventBudget");
        register(RFP_BUILDER,          "RFP & Sourcing",         "Issue RFPs and manage supplier proposals",
            EventCapability.COMMERCIAL_AND_PROCUREMENT, allPlanningRoles(), "Proposal");
        register(RISK_REGISTER,        "Risk Register",          "Identify and track event risks",
            EventCapability.RISK_AND_COMPLIANCE, allPlanningRoles(), "RiskItem");
        register(COMPLIANCE_TRACKER,   "Compliance Tracker",     "Track permits, insurance and compliance items",
            EventCapability.RISK_AND_COMPLIANCE, roles(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD), null);
        register(TEAM_MANAGER,         "Team Manager",           "Manage event team members and workstream leads",
            EventCapability.TEAM_AND_DELIVERY, roles(EventRole.LEAD_PLANNER), "EventTeamMember");
        register(TASK_BOARD,           "Task Board",             "Track delivery tasks across workstreams",
            EventCapability.TEAM_AND_DELIVERY, allPlanningRoles(), "ServiceTask");
    }

    public Collection<ToolDefinition> getAll() {
        return registry.values();
    }

    public List<ToolDefinition> getByCapability(EventCapability capability) {
        return registry.values().stream()
            .filter(t -> t.capability() == capability)
            .toList();
    }

    public Optional<ToolDefinition> getById(String toolId) {
        return Optional.ofNullable(registry.get(toolId));
    }

    public List<ToolDefinition> getAllowedFor(EventRole role) {
        return registry.values().stream()
            .filter(t -> t.allowedRoles().contains(role))
            .toList();
    }

    public boolean exists(String toolId) {
        return registry.containsKey(toolId);
    }

    private void register(String id, String name, String description,
                          EventCapability capability, Set<EventRole> roles, String dataRoot) {
        registry.put(id, new ToolDefinition(id, name, description, capability, roles, dataRoot));
    }

    private static Set<EventRole> roles(EventRole... roles) {
        return EnumSet.copyOf(java.util.Arrays.asList(roles));
    }

    private static Set<EventRole> allPlanningRoles() {
        return EnumSet.of(EventRole.LEAD_PLANNER, EventRole.WORKSTREAM_LEAD, EventRole.SERVICE_OWNER);
    }
}
