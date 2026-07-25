package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Application-layer access to the chart of accounts.
 *
 * The chart is a small, slow-changing reference set read on nearly every budget
 * screen, so the port is deliberately narrow: resolve the categories a tenant can
 * use, and look one up by code or id. Application services depend on this rather
 * than the JPA repository, keeping the hexagonal dependency direction intact.
 */
public interface CostCategoryPort {

    /**
     * Lists the categories a tenant may assign: the system-seeded defaults plus
     * that tenant's own additions, in display order.
     *
     * Retired categories are excluded — historical budgets still report against
     * them, but nothing new should be filed under one.
     */
    List<CostCategory> findAssignableCostCategories(UUID organizationId);

    /**
     * Resolves a category by its machine code within a tenant's scope.
     *
     * A tenant's own row wins over a system default of the same code, so an
     * organization can override a shipped category without the seed fighting it.
     */
    Optional<CostCategory> findCostCategoryByCode(UUID organizationId, String code);

    /** Loads one category by id, including retired ones, for historical reads. */
    Optional<CostCategory> findCostCategoryById(UUID costCategoryId);

    /** Saves a tenant's own category, or an edit to one. */
    CostCategory saveCostCategory(CostCategory costCategory);
}
