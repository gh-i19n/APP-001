package org.i19n.eventorch.shared.infrastructure;

import lombok.RequiredArgsConstructor;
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
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfigurationSource;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@RequiredArgsConstructor
public class SecurityConfiguration {

    private final TenantFilter tenantFilter;
    private final CorsConfigurationSource corsConfigurationSource;

    @Value("${jwt.secret}")
    private String jwtSecret;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        return http
            .cors(cors -> cors.configurationSource(corsConfigurationSource))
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
                .requestMatchers("/api-docs/**", "/swagger-ui/**").permitAll()
                .anyRequest().authenticated()
            )
            .oauth2ResourceServer(oauth2 -> oauth2
                .bearerTokenResolver(request -> {
                    if (shouldIgnoreBearerToken(request.getMethod(), request.getRequestURI())) {
                        return null;
                    }
                    // EventSource (SSE) cannot set an Authorization header, so
                    // the token also arrives as ?access_token= on the stream.
                    DefaultBearerTokenResolver resolver = new DefaultBearerTokenResolver();
                    resolver.setAllowUriQueryParameter(true);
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
        return "POST".equals(method) && path.startsWith("/api/v1/workspace-invitations/")
            && path.endsWith("/accept");
    }

    @Bean
    public JwtDecoder jwtDecoder() {
        var key = new SecretKeySpec(
            jwtSecret.getBytes(StandardCharsets.UTF_8),
            "HmacSHA256"
        );
        return NimbusJwtDecoder.withSecretKey(key)
            .macAlgorithm(MacAlgorithm.HS256)
            .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

}
