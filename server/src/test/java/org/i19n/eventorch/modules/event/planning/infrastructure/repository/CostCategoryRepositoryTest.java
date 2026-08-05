package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Exercises the chart-of-accounts adapter against a real persistence context.
 *
 * Two behaviours here are easy to get wrong and expensive to discover late: the
 * scope query has to return system defaults alongside one tenant's own rows while
 * hiding every other tenant's, and a tenant override has to win over the shipped
 * default of the same code. Both are plain SQL semantics rather than business
 * rules, which is exactly why they deserve a test rather than a careful reading.
 */
@SpringBootTest
class CostCategoryRepositoryTest {

    @Autowired
    private CostCategoryRepository repository;

    private UUID tenant;
    private UUID otherTenant;

    @BeforeEach
    void setUp() {
        repository.deleteAll();
        tenant = UUID.randomUUID();
        otherTenant = UUID.randomUUID();
    }

    @Test
    void assignableCategoriesCombineSystemDefaultsWithTheTenantsOwn() {
        save(null, "VENUE_AND_PRODUCTION", "Venue & production", 30, true);
        save(tenant, "GIFTING", "Gifting", 100, true);
        save(otherTenant, "SPONSORSHIP", "Sponsorship", 100, true);

        assertThat(repository.findAssignableCostCategories(tenant))
                .extracting(CostCategory::getCode)
                .containsExactly("VENUE_AND_PRODUCTION", "GIFTING")
                .doesNotContain("SPONSORSHIP");
    }

    @Test
    void retiredCategoriesAreNotAssignableButRemainReadableById() {
        CostCategory retired = save(null, "LEGACY_HOLDING", "Legacy holding", 999, false);

        assertThat(repository.findAssignableCostCategories(tenant))
                .extracting(CostCategory::getCode)
                .doesNotContain("LEGACY_HOLDING");
        assertThat(repository.findCostCategoryById(retired.getId()))
                .as("historical budgets still report against retired categories")
                .isPresent();
    }

    @Test
    void aTenantOverrideWinsOverTheSystemDefaultOfTheSameCode() {
        save(null, "TEAM_AND_DELIVERY", "Team & delivery", 90, true);
        save(tenant, "TEAM_AND_DELIVERY", "Crew, staffing & delivery", 90, true);

        assertThat(repository.findCostCategoryByCode(tenant, "TEAM_AND_DELIVERY"))
                .get()
                .satisfies(category -> {
                    assertThat(category.getDisplayName()).isEqualTo("Crew, staffing & delivery");
                    assertThat(category.getOrganizationId()).isEqualTo(tenant);
                });
    }

    @Test
    void aTenantWithoutAnOverrideResolvesTheSystemDefault() {
        save(null, "TEAM_AND_DELIVERY", "Team & delivery", 90, true);
        save(otherTenant, "TEAM_AND_DELIVERY", "Someone else's wording", 90, true);

        assertThat(repository.findCostCategoryByCode(tenant, "TEAM_AND_DELIVERY"))
                .get()
                .satisfies(category -> {
                    assertThat(category.getDisplayName()).isEqualTo("Team & delivery");
                    assertThat(category.isSystemDefault()).isTrue();
                });
    }

    private CostCategory save(UUID organizationId, String code, String displayName,
            int sortOrder, boolean active) {
        CostCategory category = new CostCategory();
        category.setId(UUID.randomUUID());
        category.setOrganizationId(organizationId);
        category.setCode(code);
        category.setDisplayName(displayName);
        category.setSortOrder(sortOrder);
        category.setActive(active);
        category.setCreatedAt(Instant.now());
        category.setUpdatedAt(Instant.now());
        return repository.saveCostCategory(category);
    }
}
