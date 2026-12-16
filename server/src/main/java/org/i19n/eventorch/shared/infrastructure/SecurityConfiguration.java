package org.i19n.eventorch.shared.infrastructure;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.security.CredentialVersionLookup;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfigurationSource;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@RequiredArgsConstructor
public class SecurityConfiguration {

    private final TenantFilter tenantFilter;
    private final CorsConfigurationSource corsConfigurationSource;
    private final CredentialVersionLookup credentialVersionLookup;

    @Value("${jwt.secret}")
    private String jwtSecret;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        return http
            .cors(cors -> cors.configurationSource(corsConfigurationSource))
            // This API does not authenticate from cookies or HTTP sessions.
            // Protected application calls use explicit bearer headers; public
            // routes use their capability credentials. Cookie-backed browser
            // flows stay on the same-origin Next BFF, which checks Origin and
            // Fetch Metadata before forwarding. Do not add cookie authentication
            // here without enabling CSRF.
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(sessionManagement ->
                sessionManagement.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(authorize -> authorize
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/api/v1/authentication/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/supplier-network/register").permitAll()
                .requestMatchers("/api/v1/public/**").permitAll()
                .requestMatchers("/api/v1/client/**").permitAll()
                .requestMatchers("/api/v1/vendor/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/workspace-invitations/*").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/workspace-invitations/*/accept").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/organization-invitations/*").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/organization-invitations/*/accept").permitAll()
                .requestMatchers("/api-docs/**", "/swagger-ui/**").permitAll()
                .anyRequest().authenticated()
            )
            .oauth2ResourceServer(oauth2 -> oauth2
                .bearerTokenResolver(request -> {
                    if (shouldIgnoreBearerToken(request.getMethod(), request.getRequestURI())) {
                        return null;
                    }
                    DefaultBearerTokenResolver resolver = new DefaultBearerTokenResolver();
                    return resolver.resolve(request);
                })
                .jwt(jwtConfigurer -> jwtConfigurer.decoder(jwtDecoder()))
            )
            .addFilterAfter(tenantFilter, org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter.class)
            .build();
    }

    private boolean shouldIgnoreBearerToken(String method, String path) {
        if (path.startsWith("/api/v1/authentication/")) {
            return true;
        }
        if (path.startsWith("/api/v1/public/")) {
            return true;
        }
        if (path.startsWith("/api/v1/client/")
            || path.startsWith("/api/v1/vendor/")) {
            return true;
        }
        if (path.startsWith("/api-docs/") || path.startsWith("/swagger-ui/")) return true;
        if ("GET".equals(method) && path.startsWith("/api/v1/workspace-invitations/")
            && !path.endsWith("/accept")) return true;
        if ("POST".equals(method) && path.startsWith("/api/v1/workspace-invitations/")
            && path.endsWith("/accept")) return true;
        if ("GET".equals(method) && path.startsWith("/api/v1/organization-invitations/")) return true;
        return "POST".equals(method) && path.startsWith("/api/v1/organization-invitations/")
            && path.endsWith("/accept");
    }

    @Bean
    public JwtDecoder jwtDecoder() {
        var key = new SecretKeySpec(
            jwtSecret.getBytes(StandardCharsets.UTF_8),
            "HmacSHA256"
        );
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key)
            .macAlgorithm(MacAlgorithm.HS256)
            .build();
        OAuth2TokenValidator<Jwt> credentialsVersionValidator = jwt -> {
            UUID userId;
            try {
                userId = UUID.fromString(jwt.getSubject());
            } catch (IllegalArgumentException | NullPointerException exception) {
                return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Invalid user subject", null));
            }

            Object tokenVersionClaim = jwt.getClaims().get("credentials_version");
            long currentTokenVersion;
            try {
                currentTokenVersion = tokenVersionClaim instanceof Number number
                    ? number.longValue()
                    : tokenVersionClaim == null ? 0L : Long.parseLong(tokenVersionClaim.toString());
            } catch (NumberFormatException exception) {
                return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Invalid credentials version", null));
            }
            var currentVersion = credentialVersionLookup.findCurrentVersion(userId);
            if (currentVersion.isEmpty() || currentVersion.getAsLong() != currentTokenVersion) {
                return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Session has ended", null));
            }
            return OAuth2TokenValidatorResult.success();
        };
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefault(), credentialsVersionValidator));
        return decoder;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

}
