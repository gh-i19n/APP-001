# Current Feature Context

**Feature Name**: Backend Bug Fixes — Schema Mismatch + StackOverflowError + Flyway Checksum
**Status**: Done
**Started**: 2026-05-15T05:15:00+01:00
**Completed**: 2026-05-15T05:45:00+01:00

## Bug 1: `dependencies.updated_at` column does not exist

### Root Cause
V4 migration DROP+CREATEs `dependencies` table without `updated_at` column, but `ServiceDependency` extends `TenantAwareEntity` → `BaseEntity` which declares `@Column(name = "updated_at", nullable = false)`.

### Fix
Created V5 migration adding `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` to `dependencies` table.

### Affected Files
- `server/src/main/resources/db/migration/V5__add_missing_updated_at.sql`

---

## Bug 2: StackOverflowError in AuthenticationManager proxy recursion

### Root Cause
`SecurityConfiguration` declared an unused `@Bean public AuthenticationManager authenticationManager(...)` returning `configuration.getAuthenticationManager()`. Spring created a JDK dynamic proxy wrapping Security's internal `AuthenticationManager`, causing infinite recursion when `authenticate()` was called.

### Fix
Removed the unused `authenticationManager` `@Bean` method and its imports.

### Affected Files
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java:69-73`

---

## Bug 3 (Catch): `blueprint_review_items.updated_at` same issue

### Root Cause
Same as Bug 1 — `BlueprintReviewItem extends BaseEntity` which requires `updated_at` column, but table was created without it in V4.

### Fix
Added `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` to V5 migration.

### Affected Files
- `server/src/main/resources/db/migration/V5__add_missing_updated_at.sql`

---

## Bug 4 (Follow-up): Flyway checksum mismatch on V4

### Root Cause
V4 was modified in-place (added `updated_at` columns) after it had already been applied to the database. Flyway validates checksums and rejects modified migrations.

### Fix
Reverted V4 to its original content. Moved the `updated_at` column additions to a new V5 migration using `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.

### Affected Files
- `server/src/main/resources/db/migration/V4__planning_services.sql` (reverted)
- `server/src/main/resources/db/migration/V5__add_missing_updated_at.sql` (new)

---

## Verification
- `./gradlew test` — BUILD SUCCESSFUL, all existing tests pass
- Docker rebuild + restart needed to apply V5 migration
- Manual: curl authenticated endpoints (events, dependencies) will no longer 500
