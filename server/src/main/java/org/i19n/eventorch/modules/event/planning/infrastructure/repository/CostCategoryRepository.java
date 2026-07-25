package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.CostCategoryPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Spring Data adapter for the chart of accounts.
 *
 * Follows the same shape as {@code ServiceRequirementRepository}: the interface
 * both extends {@link JpaRepository} and implements the application port, so the
 * application layer never sees a Spring Data type.
 */
public interface CostCategoryRepository
    extends JpaRepository<CostCategory, UUID>, CostCategoryPort {

    /**
     * System defaults (organization_id IS NULL) plus this tenant's own rows.
     *
     * Written as an explicit query because the null-or-match condition cannot be
     * derived from a Spring Data method name. Ordering is by sort_order then name
     * so budget rollups render in a stable, intentional sequence rather than
     * insertion order.
     */
    @Query("""
        SELECT c FROM CostCategory c
        WHERE c.active = true
          AND (c.organizationId IS NULL OR c.organizationId = :organizationId)
        ORDER BY c.sortOrder ASC, c.displayName ASC
        """)
    List<CostCategory> findAssignable(@Param("organizationId") UUID organizationId);

    @Override
    default List<CostCategory> findAssignableCostCategories(UUID organizationId) {
        return findAssignable(organizationId);
    }

    /**
     * Both scopes for one code, tenant row first.
     *
     * Returning a list rather than a single row lets the port prefer a tenant's
     * override over the shipped default without a second query.
     */
    @Query("""
        SELECT c FROM CostCategory c
        WHERE c.code = :code
          AND (c.organizationId IS NULL OR c.organizationId = :organizationId)
        ORDER BY CASE WHEN c.organizationId IS NULL THEN 1 ELSE 0 END
        """)
    List<CostCategory> findByCodeInScope(
        @Param("organizationId") UUID organizationId,
        @Param("code") String code);

    @Override
    default Optional<CostCategory> findCostCategoryByCode(UUID organizationId, String code) {
        return findByCodeInScope(organizationId, code).stream().findFirst();
    }

    @Override
    default Optional<CostCategory> findCostCategoryById(UUID costCategoryId) {
        return findById(costCategoryId);
    }

    @Override
    default CostCategory saveCostCategory(CostCategory costCategory) {
        return save(costCategory);
    }
}
