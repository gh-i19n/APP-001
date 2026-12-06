package org.i19n.eventorch.modules.event.interfaces;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.i19n.eventorch.modules.event.planning.application.EventPermissions;
import org.springframework.web.context.WebApplicationContext;
import com.jayway.jsonpath.JsonPath;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class EventControllerIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @MockitoBean
    private EventPermissions eventPermissions;

    private MockMvc mockMvc;

    // Event creation checks the caller's stored organization membership for the
    // events.create claim, so the token must name a real user and organization.
    // Each test registers its own organization (the founder is ORG_ADMIN) and
    // signs its requests as that founder.
    private UUID testOrgId;
    private UUID testUserId;
    private String testEmail;

    @BeforeEach
    void setup() throws Exception {
        when(eventPermissions.canByEventIdOrSlug(anyString(), anyString())).thenReturn(true);
        when(eventPermissions.canEventAction(anyString(), anyString())).thenReturn(true);
        mockMvc = MockMvcBuilders
                .webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
        registerTestOrganization();
    }

    private void registerTestOrganization() throws Exception {
        testEmail = "event-tester-%s@example.com".formatted(UUID.randomUUID());
        String body = """
                {
                    "email": "%s",
                    "password": "password123",
                    "firstName": "Event",
                    "lastName": "Tester",
                    "organizationName": "Event Tester Org"
                }
                """.formatted(testEmail);

        String response = mockMvc.perform(post("/api/v1/authentication/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        testUserId = UUID.fromString(JsonPath.read(response, "$.data.user.id"));
        testOrgId = UUID.fromString(JsonPath.read(response, "$.data.activeOrganization.id"));
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor validJwt() {
        return jwt().jwt(j -> j
                .subject(testUserId.toString())
                .claim("organization_id", testOrgId.toString())
                .claim("email", testEmail));
    }

    private String registerAndReturnAccessToken() throws Exception {
        String email = "events-token-%s@example.com".formatted(UUID.randomUUID());
        String body = """
                {
                    "email": "%s",
                    "password": "password123",
                    "firstName": "Events",
                    "lastName": "Token",
                    "organizationName": "Events Token Org"
                }
                """.formatted(email);

        String response = mockMvc.perform(post("/api/v1/authentication/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.accessToken", notNullValue()))
                .andReturn()
                .getResponse()
                .getContentAsString();

        return response.replaceAll(".*\"accessToken\":\"([^\"]+)\".*", "$1");
    }

    @Nested
    @DisplayName("Create Event")
    class CreateEvent {

        @Test
        @DisplayName("creates event and returns 201 with full response")
        void shouldCreateEvent() throws Exception {
            String body = """
                    {
                        "name": "Q3 Leadership Offsite",
                        "description": "Annual leadership summit",
                        "eventType": "CORPORATE_EVENT",
                        "venueName": "Grand Hyatt",
                        "venueAddress": "123 Main St, NY",
                        "timezone": "America/New_York",
                        "startDate": "2026-09-15",
                        "endDate": "2026-09-17"
                    }
                    """;

            mockMvc.perform(post("/api/v1/events")
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.status").value("success"))
                    .andExpect(jsonPath("$.data.id", notNullValue()))
                    .andExpect(jsonPath("$.data.name").value("Q3 Leadership Offsite"))
                    .andExpect(jsonPath("$.data.eventType").value("CORPORATE_EVENT"))
                    .andExpect(jsonPath("$.data.status").value("PLANNING"))
                    .andExpect(jsonPath("$.data.venueName").value("Grand Hyatt"))
                    .andExpect(jsonPath("$.data.totalServices").value(0))
                    .andExpect(jsonPath("$.data.completedServices").value(0))
                    .andExpect(jsonPath("$.data.blockedServices").value(0))
                    .andExpect(jsonPath("$.data.createdBy", notNullValue()))
                    .andExpect(jsonPath("$.data.createdAt", notNullValue()))
                    .andExpect(jsonPath("$.data.updatedAt", notNullValue()))
                    .andExpect(jsonPath("$.data.organizationId").value(testOrgId.toString()));
        }

        @Test
        @DisplayName("rejects create with blank name")
        void shouldRejectBlankName() throws Exception {
            String body = """
                    {
                        "name": "",
                        "eventType": "CORPORATE_EVENT"
                    }
                    """;

            mockMvc.perform(post("/api/v1/events")
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.status").value("error"))
                    .andExpect(jsonPath("$.message", containsString("Validation")));
        }

        @Test
        @DisplayName("creates event with minimal fields (defaults apply)")
        void shouldCreateEventWithDefaults() throws Exception {
            // A start date is the one field a manually created event must carry
            // (only brief-created events may omit it); everything else defaults.
            String body = """
                    {"name": "Minimal Event", "startDate": "2026-09-15"}
                    """;

            mockMvc.perform(post("/api/v1/events")
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.data.name").value("Minimal Event"))
                    .andExpect(jsonPath("$.data.eventType").value("CORPORATE_EVENT"))
                    .andExpect(jsonPath("$.data.status").value("PLANNING"))
                    .andExpect(jsonPath("$.data.blockPropagation").value("SOFT"))
                    // ADR-006: an unknown event timezone stays null; UTC is never implied.
                    .andExpect(jsonPath("$.data.timezone").value(org.hamcrest.Matchers.nullValue()));
        }
    }

    @Nested
    @DisplayName("List Events")
    class ListEvents {

        @Test
        @DisplayName("returns paginated list of events")
        void shouldListEvents() throws Exception {
            // Two of the two event types there now are. CONFERENCE used to seed
            // the first of these; it was retired along with the other
            // about-the-event values, leaving corporate and social.
            createEvent("Alpha Event", "SOCIAL_EVENT");
            createEvent("Beta Event", "CORPORATE_EVENT");

            mockMvc.perform(get("/api/v1/events")
                    .with(validJwt())
                    .param("page", "0")
                    .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("success"))
                    .andExpect(jsonPath("$.data.content", notNullValue()))
                    .andExpect(jsonPath("$.data.page").value(0))
                    .andExpect(jsonPath("$.data.size").value(10));
        }

        @Test
        @DisplayName("accepts access token issued by registration")
        void shouldListEventsWithIssuedAccessToken() throws Exception {
            String accessToken = registerAndReturnAccessToken();

            mockMvc.perform(get("/api/v1/events")
                    .header("Authorization", "Bearer " + accessToken)
                    .param("page", "0")
                    .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("success"))
                    .andExpect(jsonPath("$.data.content", notNullValue()));
        }

        @Test
        @DisplayName("filters events by status")
        void shouldFilterByStatus() throws Exception {
            createEvent("Planning Event", "CORPORATE_EVENT");

            mockMvc.perform(get("/api/v1/events")
                    .with(validJwt())
                    .param("status", "PLANNING")
                    .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.content").isArray());
        }

        @Test
        @DisplayName("searches events by name")
        void shouldSearchByName() throws Exception {
            createEvent("Unique Searchable Event Name", "CORPORATE_EVENT");

            mockMvc.perform(get("/api/v1/events")
                    .with(validJwt())
                    .param("search", "Searchable")
                    .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.content").isArray());
        }

        @Test
        @DisplayName("filters events by status and search")
        void shouldFilterByStatusAndSearch() throws Exception {
            createEvent("Planner Search Match", "CORPORATE_EVENT");
            createEvent("Planner Other Event", "CORPORATE_EVENT");

            mockMvc.perform(get("/api/v1/events")
                    .with(validJwt())
                    .param("status", "PLANNING")
                    .param("search", "Search Match")
                    .param("size", "10"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.content").isArray())
                    .andExpect(jsonPath("$.data.content[0].name").value("Planner Search Match"));
        }
    }

    @Nested
    @DisplayName("Get Event by ID")
    class GetEventById {

        @Test
        @DisplayName("returns event for valid ID")
        void shouldReturnEvent() throws Exception {
            String eventId = createEvent("Get Me Event", "CORPORATE_EVENT");

            mockMvc.perform(get("/api/v1/events/" + eventId)
                    .with(validJwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.name").value("Get Me Event"));
        }

        @Test
        @DisplayName("returns 404 for non-existent event")
        void shouldReturn404() throws Exception {
            mockMvc.perform(get("/api/v1/events/" + UUID.randomUUID())
                    .with(validJwt()))
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.status").value("error"));
        }
    }

    @Nested
    @DisplayName("Update Event")
    class UpdateEvent {

        @Test
        @DisplayName("updates event fields")
        void shouldUpdateEvent() throws Exception {
            String eventId = createEvent("Original Name", "CORPORATE_EVENT");
            String originalSlug = "original-name-" + eventId.replace("-", "").substring(0, 6);

            String updateBody = """
                    {
                        "name": "Updated Name",
                        "venueName": "New Venue"
                    }
                    """;

            mockMvc.perform(put("/api/v1/events/" + eventId)
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(updateBody))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.name").value("Updated Name"))
                    // Renaming keeps the slug so links already shared keep working.
                    .andExpect(jsonPath("$.data.slug").value(originalSlug))
                    .andExpect(jsonPath("$.data.venueName").value("New Venue"));

            mockMvc.perform(get("/api/v1/events/" + originalSlug)
                    .with(validJwt()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.name").value("Updated Name"))
                    .andExpect(jsonPath("$.data.slug").value(originalSlug));
        }

        @Test
        @DisplayName("returns 404 when updating non-existent event")
        void shouldReturn404ForMissingEvent() throws Exception {
            String updateBody = """
                    {"name": "Ghost Event"}
                    """;

            mockMvc.perform(put("/api/v1/events/" + UUID.randomUUID())
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(updateBody))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("Delete Event")
    class DeleteEvent {

        @Test
        @DisplayName("deletes event and returns 204")
        void shouldDeleteEvent() throws Exception {
            String eventId = createEvent("Delete Me", "CORPORATE_EVENT");

            mockMvc.perform(delete("/api/v1/events/" + eventId)
                    .with(validJwt()))
                    .andExpect(status().isNoContent());

            mockMvc.perform(get("/api/v1/events/" + eventId)
                    .with(validJwt()))
                    .andExpect(status().isNotFound());
        }

        @Test
        @DisplayName("returns 404 when deleting non-existent event")
        void shouldReturn404ForMissingDelete() throws Exception {
            mockMvc.perform(delete("/api/v1/events/" + UUID.randomUUID())
                    .with(validJwt()))
                    .andExpect(status().isNotFound());
        }
    }

    @Nested
    @DisplayName("Change Event Status")
    class ChangeEventStatus {

        @Test
        @DisplayName("transitions event from PLANNING to COORDINATION")
        void shouldTransitionStatus() throws Exception {
            String eventId = createEvent("Status Event", "CORPORATE_EVENT");

            String body = """
                    {
                        "newStatus": "COORDINATION",
                        "reason": "Blueprint locked"
                    }
                    """;

            mockMvc.perform(patch("/api/v1/events/" + eventId + "/status")
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.status").value("COORDINATION"));
        }

        @Test
        @DisplayName("rejects invalid transition (returns 422)")
        void shouldRejectInvalidTransition() throws Exception {
            String eventId = createEvent("Bad Transition Event", "CORPORATE_EVENT");

            String body = """
                    {
                        "newStatus": "COMPLETED",
                        "reason": "Trying to skip stages"
                    }
                    """;

            mockMvc.perform(patch("/api/v1/events/" + eventId + "/status")
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                    .andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.status").value("error"))
                    .andExpect(jsonPath("$.message", containsString("Cannot transition")));
        }

        @Test
        @DisplayName("rejects transition with missing newStatus")
        void shouldRejectMissingStatus() throws Exception {
            String eventId = createEvent("Missing Status Event", "CORPORATE_EVENT");

            String body = """
                    {
                        "reason": "No status field"
                    }
                    """;

            mockMvc.perform(patch("/api/v1/events/" + eventId + "/status")
                    .with(validJwt())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body))
                    .andExpect(status().isBadRequest());
        }
    }

    private String createEvent(String name, String eventType) throws Exception {
        // Manually created events require a start date.
        String body = """
                {
                    "name": "%s",
                    "eventType": "%s",
                    "startDate": "2026-09-15"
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
}
