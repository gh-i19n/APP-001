# Known Issues & Technical Debt

Format:
- **Issue**: Brief description
- **Impact**:
- **Workaround**:
- **Mitigation Plan**:
- **Date**: YYYY-MM-DD

---

- **Issue**: Frontend full lint currently fails because `apps/eventorch-app/app/api/auth/session/route.ts` has unused `cookies` and `verifyMeta` imports.
- **Impact**: `pnpm --filter eventorch lint` exits non-zero with warnings-as-errors, even when targeted event-module lint passes.
- **Workaround**: Run targeted ESLint for changed files when verifying unrelated frontend work, or remove the unused imports in a cleanup chunk.
- **Mitigation Plan**: Clean up the auth session route imports before using full app lint as a merge gate again.
- **Date**: 2026-05-13

---

- **Issue**: `TenantContext.getOrganizationId()` throws `IllegalStateException` (500) on authenticated requests to `/api/v1/events` because `TenantFilter` runs before `BearerTokenAuthenticationFilter` in the security filter chain.
- **Impact**: All authenticated API endpoints return 500 instead of data.
- **Root Cause**: `SecurityConfiguration` placed the `TenantFilter` using `.addFilterAfter(tenantFilter, UsernamePasswordAuthenticationFilter.class)`, but in an OAuth2 resource server configuration, `UsernamePasswordAuthenticationFilter` is not in the chain. Spring Security positioned the filter at a default location before `BearerTokenAuthenticationFilter`, so the JWT was authenticated AFTER the tenant context was populated (i.e., never populated).
- **Fix**: Changed to `.addFilterAfter(tenantFilter, BearerTokenAuthenticationFilter.class)` so the JWT is authenticated first, then the tenant context is populated from its claims.
- **Date**: 2026-05-13
