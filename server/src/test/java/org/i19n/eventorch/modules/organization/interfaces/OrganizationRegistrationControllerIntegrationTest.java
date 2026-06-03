package org.i19n.eventorch.modules.organization.interfaces;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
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

    @Nested
    @DisplayName("Registration")
    class Registration {

        @Test
        @DisplayName("creates organization and user, returns JWT")
        void shouldCreateOrganizationAndReturnTokens() throws Exception {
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
        @DisplayName("ignores stale bearer token on registration")
        void shouldIgnoreStaleBearerTokenOnRegistration() throws Exception {
            String requestBody = """
                {
                    "email": "stale-register@example.com",
                    "password": "password123",
                    "firstName": "Stale",
                    "lastName": "Register",
                    "organizationName": "Stale Register Corp"
                }
                """;

            mockMvc.perform(post("/api/v1/authentication/register")
                    .header("Authorization", "Bearer definitely-invalid")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(requestBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.accessToken", notNullValue()))
                .andExpect(jsonPath("$.data.refreshToken", notNullValue()))
                .andExpect(jsonPath("$.data.user.email").value("stale-register@example.com"));
        }

        @Test
        @DisplayName("rejects duplicate email")
        void shouldRejectDuplicateEmail() throws Exception {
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
        @DisplayName("allows duplicate organization names by generating unique slugs")
        void shouldAllowDuplicateOrganizationNames() throws Exception {
            String firstRequestBody = """
                {
                    "email": "first-org@example.com",
                    "password": "password123",
                    "firstName": "First",
                    "lastName": "Admin",
                    "organizationName": "Shared Org"
                }
                """;
            String secondRequestBody = """
                {
                    "email": "second-org@example.com",
                    "password": "password123",
                    "firstName": "Second",
                    "lastName": "Admin",
                    "organizationName": "Shared Org"
                }
                """;

            mockMvc.perform(post("/api/v1/authentication/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(firstRequestBody))
                .andExpect(status().isCreated());

            mockMvc.perform(post("/api/v1/authentication/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(secondRequestBody))
                .andExpect(status().isCreated());
        }

        @Test
        @DisplayName("rejects short password")
        void shouldRejectShortPassword() throws Exception {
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

    @Nested
    @DisplayName("Login")
    class Login {

        @Test
        @DisplayName("returns JWT tokens for valid credentials")
        void shouldReturnTokensForValidCredentials() throws Exception {
            String registerBody = """
                {
                    "email": "login-test@example.com",
                    "password": "password123",
                    "firstName": "David",
                    "lastName": "Wilson",
                    "organizationName": "Delta Ltd"
                }
                """;
            mockMvc.perform(post("/api/v1/authentication/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(registerBody))
                .andExpect(status().isCreated());

            String loginBody = """
                {
                    "email": "login-test@example.com",
                    "password": "password123"
                }
                """;

            mockMvc.perform(post("/api/v1/authentication/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken", notNullValue()))
                .andExpect(jsonPath("$.data.refreshToken", notNullValue()))
                .andExpect(jsonPath("$.data.user.email").value("login-test@example.com"));
        }

        @Test
        @DisplayName("ignores stale bearer token on login")
        void shouldIgnoreStaleBearerTokenOnLogin() throws Exception {
            String registerBody = """
                {
                    "email": "stale-login@example.com",
                    "password": "password123",
                    "firstName": "Stale",
                    "lastName": "Login",
                    "organizationName": "Stale Login Ltd"
                }
                """;
            mockMvc.perform(post("/api/v1/authentication/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(registerBody))
                .andExpect(status().isCreated());

            String loginBody = """
                {
                    "email": "stale-login@example.com",
                    "password": "password123"
                }
                """;

            mockMvc.perform(post("/api/v1/authentication/login")
                    .header("Authorization", "Bearer definitely-invalid")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken", notNullValue()))
                .andExpect(jsonPath("$.data.refreshToken", notNullValue()))
                .andExpect(jsonPath("$.data.user.email").value("stale-login@example.com"));
        }

        @Test
        @DisplayName("rotates refresh token")
        void shouldRotateRefreshToken() throws Exception {
            String registerBody = """
                {
                    "email": "refresh-test@example.com",
                    "password": "password123",
                    "firstName": "Renee",
                    "lastName": "Token",
                    "organizationName": "Refresh Ltd"
                }
                """;
            String registerResponse = mockMvc.perform(post("/api/v1/authentication/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(registerBody))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

            String refreshToken = registerResponse.replaceAll(
                ".*\"refreshToken\":\"([^\"]+)\".*",
                "$1"
            );

            mockMvc.perform(post("/api/v1/authentication/refresh")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {
                            "refreshToken": "%s"
                        }
                        """.formatted(refreshToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken", notNullValue()))
                .andExpect(jsonPath("$.data.refreshToken", notNullValue()));

            mockMvc.perform(post("/api/v1/authentication/refresh")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {
                            "refreshToken": "%s"
                        }
                        """.formatted(refreshToken)))
                .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("rejects wrong password")
        void shouldRejectWrongPassword() throws Exception {
            String registerBody = """
                {
                    "email": "wrong-pass@example.com",
                    "password": "password123",
                    "firstName": "Eve",
                    "lastName": "Taylor",
                    "organizationName": "Epsilon LLC"
                }
                """;
            mockMvc.perform(post("/api/v1/authentication/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(registerBody))
                .andExpect(status().isCreated());

            String loginBody = """
                {
                    "email": "wrong-pass@example.com",
                    "password": "wrongpassword"
                }
                """;

            mockMvc.perform(post("/api/v1/authentication/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
                .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("rejects non-existent email")
        void shouldRejectNonExistentEmail() throws Exception {
            String loginBody = """
                {
                    "email": "no-such-user@example.com",
                    "password": "password123"
                }
                """;

            mockMvc.perform(post("/api/v1/authentication/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(loginBody))
                .andExpect(status().isUnauthorized());
        }
    }
}
