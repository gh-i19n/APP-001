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

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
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
            .andExpect(jsonPath("$.data.services[0].serviceReady").exists())
            .andExpect(jsonPath("$.data.services[0].assignmentStatus").exists())
            .andExpect(jsonPath("$.data.services[0].confirmationStatus").exists())
            .andExpect(jsonPath("$.data.services[0].executionStatus").exists())
            .andExpect(jsonPath("$.data.services[0].readinessRequirements.length()").value(5))
            .andExpect(jsonPath("$.data.services[0].readinessRequirements[0].type").value("PROVIDER_ASSIGNED"))
            .andExpect(jsonPath("$.data.services[0].readinessRequirements[0].satisfied").value(false))
            .andExpect(jsonPath("$.data.services[0].readinessRequirements[0].message").value("Assign a provider or service owner."))
            .andExpect(jsonPath("$.data.services[0].blockedReasons").exists())
            .andExpect(jsonPath("$.data.graph.nodes[0].serviceReady").exists())
            .andExpect(jsonPath("$.data.graph.nodes[0].readinessRequirements.length()").value(5))
            .andExpect(jsonPath("$.data.graph.edges[0].label").exists());
    }

    @Test
    @DisplayName("refuses to lock plans that are not service-ready")
    void shouldRejectPlanLockWhenNotReady() throws Exception {
        String eventId = createEvent("Plan Lock Not Ready Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 100}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt()))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("Plan is not ready to lock")));
    }

    @Test
    @DisplayName("locks plans that are service-ready, graph-valid, and unblocked")
    void shouldLockReadyPlan() throws Exception {
        String eventId = createEvent("Plan Lock Ready Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 100}"))
            .andExpect(status().isOk());

        String servicesResponse = mockMvc.perform(get("/api/v1/events/" + eventId + "/services")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();

        for (String serviceId : jsonValues(servicesResponse, "id")) {
            changePlanningServiceStatus(eventId, serviceId, "ASSIGNED");
            changePlanningServiceStatus(eventId, serviceId, "CONFIRMED");
        }

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planning/snapshot")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.lockReadiness.status").value("READY_TO_LOCK"))
            .andExpect(jsonPath("$.data.lockReadiness.lockable").value(true));

        mockMvc.perform(post("/api/v1/events/" + eventId + "/planning/lock")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eventPlan.status").value("COORDINATION"))
            .andExpect(jsonPath("$.data.lockReadiness.status").value("LOCKED"));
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

        changePlanningServiceStatus(eventId, serviceId, "ASSIGNED");

        mockMvc.perform(patch("/api/v1/events/" + eventId + "/planning/services/" + serviceId + "/status")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"CONFIRMED\"}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.message", containsString("not ready to confirm")))
            .andExpect(jsonPath("$.errors.length()", greaterThan(0)));
    }

    @Test
    @DisplayName("lifts downstream blockers when venue readiness is confirmed")
    void shouldLiftVenueDependencyBlockersAfterConfirmation() throws Exception {
        String eventId = createEvent("Venue Dependency Sync Event", "CORPORATE_EVENT");

        mockMvc.perform(post("/api/v1/events/" + eventId + "/plan-engine/generate")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"attendeeCount\": 90}"))
            .andExpect(status().isOk());

        String servicesResponse = mockMvc.perform(get("/api/v1/events/" + eventId + "/services")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        String venueServiceId = firstJsonValue(servicesResponse, "id");

        changePlanningServiceStatus(eventId, venueServiceId, "ASSIGNED");
        changePlanningServiceStatus(eventId, venueServiceId, "CONFIRMED");

        mockMvc.perform(get("/api/v1/events/" + eventId + "/planning/snapshot")
                .with(validJwt()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.services[?(@.id == '" + venueServiceId + "')].serviceReady")
                .value(contains(true)))
            .andExpect(jsonPath("$.data.graph.nodes[?(@.id == '" + venueServiceId + "')].serviceReady")
                .value(contains(true)))
            .andExpect(jsonPath("$.data.dependencies[?(@.sourceServiceId == '" + venueServiceId + "')].id")
                .value(hasSize(greaterThan(0))))
            .andExpect(jsonPath("$.data.dependencies[?(@.sourceServiceId == '" + venueServiceId + "')].sourceSatisfied")
                .value(everyItem(is(true))))
            .andExpect(jsonPath("$.data.dependencies[?(@.sourceServiceId == '" + venueServiceId + "')].activeBlocking")
                .value(everyItem(is(false))))
            .andExpect(jsonPath("$.data.services[*].blockedReasons[?(@.sourceServiceId == '" + venueServiceId + "')].sourceServiceId")
                .value(empty()));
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

    private void changePlanningServiceStatus(String eventId, String serviceId, String newStatus) throws Exception {
        if ("CONFIRMED".equals(newStatus)) {
            prepareServiceForConfirmation(eventId, serviceId);
        }
        String body = """
            {
                "status": "%s"
            }
            """.formatted(newStatus);

        mockMvc.perform(patch("/api/v1/events/" + eventId + "/planning/services/" + serviceId + "/status")
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk());
    }

    private void prepareServiceForConfirmation(String eventId, String serviceId) throws Exception {
        String body = """
            {
                "scheduleStart": "2026-06-01",
                "scheduleEnd": "2026-06-01",
                "deliverables": [
                    {
                        "description": "Confirmation deliverable",
                        "status": "NOT_STARTED"
                    }
                ]
            }
            """;

        mockMvc.perform(put("/api/v1/events/" + eventId + "/services/" + serviceId)
                .with(validJwt())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk());
    }

    private List<String> jsonValues(String response, String fieldName) {
        Pattern pattern = Pattern.compile("\"" + fieldName + "\":\"([^\"]+)\"");
        Matcher matcher = pattern.matcher(response);
        List<String> values = new ArrayList<>();
        while (matcher.find()) {
            values.add(matcher.group(1));
        }
        if (values.isEmpty()) {
            throw new IllegalStateException("Could not find '" + fieldName + "' in response: " + response);
        }
        return values;
    }
}
