package org.i19n.eventorch.shared.infrastructure;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.TenantContext;
import org.jspecify.annotations.NonNull;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;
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
            String orgRole = jwt.getClaimAsString("org_role");
            List<String> claims = jwt.getClaimAsStringList("claims");

            tenantContext.populate(
                organizationId != null ? UUID.fromString(organizationId) : null,
                userId != null ? UUID.fromString(userId) : null,
                email,
                orgRole,
                claims != null ? Set.copyOf(claims) : Set.of()
            );
        }

        filterChain.doFilter(request, response);
    }
}
