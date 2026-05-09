package org.i19n.eventorch.shared.infrastructure;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.config.TenantContext;
import org.jspecify.annotations.NonNull;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class TenantFilter extends OncePerRequestFilter {

    private final TenantContext tenantContext;

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
        @NonNull HttpServletResponse response,
        @NonNull FilterChain filterChain) throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication != null && authentication.getPrincipal() instanceof Jwt jwt) {
            String organizationId = jwt.getClaimAsString("organization_id");
            String userId = jwt.getClaimAsString("sub");
            String email = jwt.getClaimAsString("email");

            if (organizationId != null) {
                tenantContext.setOrganizationId(UUID.fromString(organizationId));
            }
            if (userId != null) {
                tenantContext.setUserId(UUID.fromString(userId));
            }
            tenantContext.setUserEmail(email);
        }

        filterChain.doFilter(request, response);
    }
}
