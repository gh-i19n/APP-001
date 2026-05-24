package org.i19n.eventorch.modules.event.interfaces;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class PlanEngineControllerIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private org.i19n.eventorch.modules.event.infrastructure.repository.PlannedServiceRepository plannedServiceRepository;

    @Autowired
    private org.i19n.eventorch.modules.event.infrastructure.repository.PlannedDependencyRepository plannedDependencyRepository;

    private MockMvc mockMvc;

    private static final UUID TEST_ORG_ID = UUID.randomUUID();
    private static final UUID TEST_USER_ID = UUID.randomUUID();
    private static final String TEST_EMAIL = "plan-engine-tester@example.com";

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders
            .webAppContextSetup(webApplicationContext)
            .apply(springSecurity())
            .build();
    }

    @Test
    @DisplayName("continues public plan-agent intake with deterministic fallback")
    void shouldContinuePublicPlanAgentIntake() throws Exception {
        String body = """
            {
                "message": "I want to plan a corporate product launch in Lagos with a budget of 8000000 for 350 guests."
            }
            """;

        mockMvc.perform(post("/api/v1/plan-agent/continue")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("success"))
            .andExpect(jsonPath("$.data.draft.eventType").value("PRODUCT_LAUNCH"))
            .andExpect(jsonPath("$.data.draft.location").value("Lagos"))
            .andExpect(jsonPath("$.data.draft.attendeeCount").value(350))
            .andExpect(jsonPath("$.data.draft.planningBudget").value(8000000))
            .andExpect(jsonPath("$.data.readyForPlan").value(true))
            .andExpect(jsonPath("$.data.aiProvider").value("deterministic"))
            .andExpect(jsonPath("$.data.recommendedServices.length()", greaterThan(0)));
    }

    @Test
    @DisplayName("generates a deterministic service plan with dependencies")
    void shouldGenerateServicePlan() throws Exception {
        String eventId = createEvent("Plan Engine Corporate Event", "CORPORATE_EVENT");

        String body = """
            {
                "attendeeCount": 150,
                "complexity": "STANDARD",
                "planningBudget": 250000
            }
            """;

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("success"))
            .andExpect(jsonPath("$.data.createdServices", greaterThan(0)))
            .andExpect(jsonPath("$.data.createdDependencies", greaterThan(0)))
            .andExpect(jsonPath("$.data.services[0].name").value("Venue & Event Ground Readiness"))
            .andExpect(jsonPath("$.data.services[0].budgetPlanned").value(120000));

        mockMvc.perform(get("/api/v1/events/" + eventId)
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.attendeeCount").value(150))
            .andExpect(jsonPath("$.data.planningBudget").value(250000));

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planning/snapshot")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eventPlan.attendeeCount").value(150))
            .andExpect(jsonPath("$.data.eventPlan.planningBudget").value(250000));

        String updatedBody = """
            {
                "attendeeCount": 200,
                "complexity": "STANDARD",
                "planningBudget": 300000
            }
            """;

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(updatedBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.createdServices").value(0))
            .andExpect(jsonPath("$.data.services[0].budgetPlanned").value(135000));

        mockMvc.perform(get("/api/v1/events/" + eventId + "/services")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()", greaterThan(0)))
            .andExpect(jsonPath("$.data[0].budgetPlanned").value(135000));

        java.util.UUID parsedEventId = java.util.UUID.fromString(eventId);
        assertThat(plannedServiceRepository.findByEventIdOrderByCreatedAtAsc(parsedEventId))
            .isNotEmpty();
        assertThat(plannedDependencyRepository.findByEventId(parsedEventId))
            .isNotEmpty();
    }

    @Test
    @DisplayName("generates service budget estimates without persisting a planning budget when requested")
    void shouldGenerateBudgetEstimatesWithoutPlanningBudget() throws Exception {
        String eventId = createEvent("Plan Engine Prompt Event", "CORPORATE_EVENT");

        String body = """
            {
                "attendeeCount": 150,
                "complexity": "STANDARD",
                "includeBudgetEstimates": true
            }
            """;

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.services[0].budgetPlanned").value(120000));

        mockMvc.perform(get("/api/v1/events/" + eventId)
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.attendeeCount").value(150))
            .andExpect(jsonPath("$.data.planningBudget").value(nullValue()));
    }

    @Test
    @DisplayName("does not duplicate services or dependencies on repeated generation")
    void shouldBeIdempotent() throws Exception {
        String eventId = createEvent("Plan Engine Idempotent Event", "CONFERENCE");
        String body = """
            {
                "attendeeCount": 80,
                "complexity": "COMPREHENSIVE"
            }
            """;

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.createdServices", greaterThan(0)))
            .andExpect(jsonPath("$.data.createdDependencies", greaterThan(0)));

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.createdServices").value(0))
            .andExpect(jsonPath("$.data.createdDependencies").value(0))
            .andExpect(jsonPath("$.data.skippedServices", greaterThan(0)))
            .andExpect(jsonPath("$.data.skippedDependencies", greaterThan(0)));
    }

    @Test
    @DisplayName("returns a planning snapshot with synchronized plan and graph projections")
    void shouldReturnPlanningSnapshot() throws Exception {
        String eventId = createEvent("Planning Snapshot Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 120}"))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planning/snapshot")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("success"))
            .andExpect(jsonPath("$.data.eventPlan.id").value(eventId))
            .andExpect(jsonPath("$.data.eventPlan.attendeeCount").value(120))
            .andExpect(jsonPath("$.data.eventPlan.planningBudget").value(nullValue()))
            .andExpect(jsonPath("$.data.typeExpectations.label").value("Corporate event"))
            .andExpect(jsonPath("$.data.typeExpectations.requiredServiceCount", greaterThan(0)))
            .andExpect(jsonPath("$.data.typeExpectations.defaultDependencyCount", greaterThan(0)))
            .andExpect(jsonPath("$.data.typeExpectations.readinessExpectations.length()").value(3))
            .andExpect(jsonPath("$.data.services.length()", greaterThan(0)))
            .andExpect(jsonPath("$.data.dependencies.length()", greaterThan(0)))
            .andExpect(jsonPath("$.data.graph.nodes.length()", greaterThan(0)))
            .andExpect(jsonPath("$.data.graph.edges.length()", greaterThan(0)))
            .andExpect(jsonPath("$.data.readiness.graphValid").value(true))
            .andExpect(jsonPath("$.data.readiness.totalServices", greaterThan(0)))
            .andExpect(jsonPath("$.data.readiness.serviceReadyPercentage").exists())
            .andExpect(jsonPath("$.data.readiness.serviceReadyServices").exists())
            .andExpect(jsonPath("$.data.lockReadiness.status").value("NOT_READY"))
            .andExpect(jsonPath("$.data.lockReadiness.lockable").value(false))
            .andExpect(jsonPath("$.data.lockReadiness.reasons.length()", greaterThan(0)))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[*].ruleType",
                hasItem("EVENT_BRIEF_COMPLETE")))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[*].ruleType",
                hasItem("BUDGET_WITHIN_PLAN")))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[*].ruleType",
                hasItem("PLANNER_APPROVED")))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[0].message", notNullValue()))
            .andExpect(jsonPath("$.data.services[0].serviceReady").exists())
            .andExpect(jsonPath("$.data.services[0].assignmentStatus").doesNotExist())
            .andExpect(jsonPath("$.data.services[0].confirmationStatus").doesNotExist())
            .andExpect(jsonPath("$.data.services[0].executionStatus").doesNotExist())
            .andExpect(jsonPath("$.data.services[0].canConfirm").doesNotExist())
            .andExpect(jsonPath("$.data.services[0].confirmationRequirements").doesNotExist())
            .andExpect(jsonPath("$.data.services[0].readinessRequirements").doesNotExist())
            .andExpect(jsonPath("$.data.services[0].blockedReasons").doesNotExist())
            .andExpect(jsonPath("$.data.graph.nodes[0].serviceReady").exists())
            .andExpect(jsonPath("$.data.graph.nodes[0].readinessRequirements").doesNotExist())
            .andExpect(jsonPath("$.data.graph.nodes[0].assignmentStatus").doesNotExist())
            .andExpect(jsonPath("$.data.graph.edges[0].label").exists());
    }

    @Test
    @DisplayName("reflects the submitted brief in the planning snapshot")
    void shouldReflectBriefInPlanningSnapshot() throws Exception {
        String eventId = createEvent("Brief Snapshot Event", "CORPORATE_EVENT");
        String body = """
            {
                "brief": "EVENT NAME:\\nEventorch: From Event Idea to Coordinated Execution\\n\\n9. PROPOSED BUDGET\\nRecommended Budget Range:\\nGBP 18,000 - GBP 25,000\\n\\n13. EVENT AGENDA\\n4:00 PM - Vendor Arrival and Final Setup"
            }
            """;

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/propose")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.planningForm.phase").value("PLANNING"))
            .andExpect(jsonPath("$.data.planningForm.sections[*].key", hasItem("brief_proposed_budget")));

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planning/snapshot")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.planningForm.phase").value("PLANNING"))
            .andExpect(jsonPath("$.data.planningForm.sections[*].key", hasItem("brief_proposed_budget")))
            .andExpect(jsonPath("$.data.planningForm.sections[*].key", hasItem("brief_event_agenda")))
            .andExpect(jsonPath("$.data.planningForm.sections[*].fields[*].label",
                hasItem(containsString("Recommended Budget Range"))));
    }

    @Test
    @DisplayName("refuses to lock plans that are not ready")
    void shouldRejectPlanLockWhenNotReady() throws Exception {
        String eventId = createEvent("Plan Lock Not Ready Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 100}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"approval\": true}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("Plan is not ready to lock")))
            .andExpect(jsonPath("$.message", containsString("event brief")));
    }

    @Test
    @DisplayName("rejects lock requests when the approval flag is missing")
    void shouldRejectLockRequestWithMissingApproval() throws Exception {
        String eventId = createEvent("Plan Lock Missing Approval Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.errors[0].path").value("approval"));
    }

    @Test
    @DisplayName("rejects lock requests when the planner does not approve")
    void shouldRejectLockRequestWhenApprovalFalse() throws Exception {
        String eventId = createEventWithFullBrief("Plan Lock False Approval Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 60, \"planningBudget\": 3000000}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"approval\": false}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("Approve the plan to lock")));
    }

    @Test
    @DisplayName("locks plans that satisfy every plan-readiness rule and carry an approval gesture")
    void shouldLockReadyPlan() throws Exception {
        String eventId = createEventWithFullBrief("Plan Lock Ready Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 60, \"planningBudget\": 3000000}"))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planning/snapshot")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.lockReadiness.status").value("NOT_READY"))
            .andExpect(jsonPath("$.data.lockReadiness.lockable").value(false))
            .andExpect(jsonPath("$.data.lockReadiness.reasons.length()").value(1))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[0].ruleType").value("PLANNER_APPROVED"));

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"approval\": true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eventPlan.status").value("COORDINATION"))
            .andExpect(jsonPath("$.data.lockReadiness.status").value("LOCKED"))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[0].ruleType").value(nullValue()))
            .andExpect(jsonPath("$.data.lockReadiness.reasons[0].message")
                .value("This plan is already locked for coordination."));

        mockMvc.perform(get("/api/v1/events/" + eventId)
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.plannerApprovedAt").exists())
            .andExpect(jsonPath("$.data.planningBudgetOverrideAcknowledged").value(false));
    }

    @Test
    @DisplayName("locks over-budget plan when planner acknowledges budget override")
    void shouldLockOverBudgetPlanWithAcknowledgment() throws Exception {
        String eventId = createEventWithFullBrief("Plan Lock Over Budget Event", "CORPORATE_EVENT");

        mockMvc.perform(put("/api/v1/events/" + eventId)
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                        "venueName": "Eko Convention Centre",
                        "venueAddress": "Eko Hotels, Victoria Island, Lagos",
                        "startDate": "2026-09-01",
                        "endDate": "2026-09-01",
                        "attendeeCount": 60,
                        "planningBudget": 100
                    }
                    """))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 60, \"planningBudget\": 100}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"approval\": true, \"acknowledgeBudgetOverride\": true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eventPlan.status").value("COORDINATION"));

        mockMvc.perform(get("/api/v1/events/" + eventId)
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.plannerApprovedAt").exists())
            .andExpect(jsonPath("$.data.planningBudgetOverrideAcknowledged").value(true));
    }

    @Test
    @DisplayName("rejects over-budget plan without acknowledgment")
    void shouldRejectOverBudgetPlanWithoutAcknowledgment() throws Exception {
        String eventId = createEventWithFullBrief("Plan Lock Over Budget No Ack Event", "CORPORATE_EVENT");

        mockMvc.perform(put("/api/v1/events/" + eventId)
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                        "venueName": "Eko Convention Centre",
                        "venueAddress": "Eko Hotels, Victoria Island, Lagos",
                        "startDate": "2026-09-01",
                        "endDate": "2026-09-01",
                        "attendeeCount": 60,
                        "planningBudget": 100
                    }
                    """))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 60, \"planningBudget\": 100}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"approval\": true, \"acknowledgeBudgetOverride\": false}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("budget")));
    }

    @Test
    @DisplayName("planning commands return an updated snapshot")
    void shouldReturnUpdatedSnapshotAfterPlanningCommand() throws Exception {
        String eventId = createEvent("Planning Snapshot Command Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 60}"))
            .andExpect(status().isOk());

        String servicesResponse = mockMvc.perform(get("/api/v1/events/" + eventId + "/services")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        String serviceId = firstJsonValue(servicesResponse, "id");

        mockMvc.perform(patch("/api/v1/events/" + eventId + "/planning/services/" + serviceId + "/status")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"ASSIGNED\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eventPlan.id").value(eventId))
            .andExpect(jsonPath("$.data.services[?(@.id == '" + serviceId + "')].status")
                .value(contains("ASSIGNED")))
            .andExpect(jsonPath("$.data.graph.nodes[?(@.id == '" + serviceId + "')].status")
                .value(contains("ASSIGNED")));
    }

    @Test
    @DisplayName("rejects confirming accepted services that are missing confirmation requirements")
    void shouldRejectConfirmingServiceWithoutScheduleAndDeliverables() throws Exception {
        String eventId = createEvent("Confirmation Gate Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 60}"))
            .andExpect(status().isOk());

        String servicesResponse = mockMvc.perform(get("/api/v1/events/" + eventId + "/services")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        String serviceId = firstJsonValue(servicesResponse, "id");

        mockMvc.perform(patch("/api/v1/events/" + eventId + "/planning/services/" + serviceId + "/status")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"ASSIGNED\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/events/" + eventId + "/planning/services/" + serviceId + "/status")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"CONFIRMED\"}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("not ready to confirm")))
            .andExpect(jsonPath("$.errors.length()", greaterThan(0)));
    }

    @Test
    @DisplayName("rejects plan generation once the blueprint is locked")
    void shouldRejectLockedEvent() throws Exception {
        String eventId = createEvent("Plan Engine Locked Event", "CORPORATE_EVENT");
        String transitionBody = """
            {
                "newStatus": "COORDINATION",
                "reason": "Blueprint locked"
            }
            """;

        mockMvc.perform(patch("/api/v1/events/" + eventId + "/status")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(transitionBody))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 50}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("Blueprint is locked")));
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor validJwt() {
        return jwt().jwt(j -> j
            .subject(TEST_USER_ID.toString())
            .claim("organization_id", TEST_ORG_ID.toString())
            .claim("email", TEST_EMAIL));
    }

    private String createEvent(String name, String eventType) throws Exception {
        String body = """
            {
                "name": "%s",
                "eventType": "%s"
            }
            """.formatted(name, eventType);

        String response = mockMvc.perform(post("/api/v1/events")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();

        int idIdx = response.indexOf("\"id\":\"");
        if (idIdx < 0) {
            throw new IllegalStateException("Could not find 'id' in response: " + response);
        }
        int start = idIdx + 6;
        int end = response.indexOf("\"", start);
        return response.substring(start, end);
    }

    private String createEventWithFullBrief(String name, String eventType) throws Exception {
        String eventId = createEvent(name, eventType);
        String body = """
            {
                "venueName": "Eko Convention Centre",
                "venueAddress": "Eko Hotels, Victoria Island, Lagos",
                "startDate": "2026-09-01",
                "endDate": "2026-09-01",
                "attendeeCount": 60,
                "planningBudget": 3000000
            }
            """;

        mockMvc.perform(put("/api/v1/events/" + eventId)
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.venueName").value(is("Eko Convention Centre")));

        return eventId;
    }

    private String firstJsonValue(String response, String fieldName) {
        String token = "\"" + fieldName + "\":\"";
        int fieldIdx = response.indexOf(token);
        if (fieldIdx < 0) {
            throw new IllegalStateException("Could not find '" + fieldName + "' in response: " + response);
        }
        int start = fieldIdx + token.length();
        int end = response.indexOf("\"", start);
        return response.substring(start, end);
    }
}
