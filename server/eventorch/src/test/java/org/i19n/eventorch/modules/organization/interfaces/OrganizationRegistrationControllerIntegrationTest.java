package org.i19n.eventorch.modules.organization.interfaces;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class OrganizationRegistrationControllerIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    @DisplayName("POST /authentication/register — creates organization and user, returns JWT")
    void registerShouldCreateOrganizationAndReturnTokens() throws Exception {
        String requestBody = """
            {
                "email": "test@example.com",
                "password": "password123",
                "firstName": "Alice",
                "lastName": "Smith",
                "organizationName": "Acme Corp"
            }
            """;

        mockMvc.perform(post("/api/v1/authentication/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.accessToken", notNullValue()))
            .andExpect(jsonPath("$.data.refreshToken", notNullValue()))
            .andExpect(jsonPath("$.data.user.email").value("test@example.com"))
            .andExpect(jsonPath("$.data.user.firstName").value("Alice"));
    }

    @Test
    @DisplayName("POST /authentication/register — rejects duplicate email")
    void registerShouldRejectDuplicateEmail() throws Exception {
        String requestBody = """
            {
                "email": "duplicate@example.com",
                "password": "password123",
                "firstName": "Bob",
                "lastName": "Jones",
                "organizationName": "Beta Inc"
            }
            """;

        mockMvc.perform(post("/api/v1/authentication/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/authentication/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
            .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("POST /authentication/register — rejects short password")
    void registerShouldRejectShortPassword() throws Exception {
        String requestBody = """
            {
                "email": "new@example.com",
                "password": "shrt",
                "firstName": "Carol",
                "lastName": "Davis",
                "organizationName": "Gamma LLC"
            }
            """;

        mockMvc.perform(post("/api/v1/authentication/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
            .andExpect(status().isBadRequest());
    }
}
