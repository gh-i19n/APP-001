package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/**
 * One line of the chart of accounts an event's cost is reported against.
 *
 * This is the reporting dimension that sits above control accounts. A workstream
 * (the control account, where budget is actually baselined) belongs to exactly
 * one cost category, so several lanes can roll up into one heading — "Venue &
 * Site Operations" and "Production & Event Technology" both report under Venue &
 * Production. That N:1 shape is what lets the Budget page and the Master Plan
 * group the same money two ways without ever contradicting each other.
 *
 * It replaces the former hardcoded {@code EventCapability} enum. A chart of
 * accounts is configurable per organization in every real finance system, so it
 * lives in a table: correcting or extending the set must not mean a code change
 * and a migration every time. A null {@link #organizationId} marks a
 * system-seeded default that every tenant sees; a populated one is a tenant's
 * own addition.
 */
@Entity
@Table(name = "cost_categories")
@Getter
@Setter
@NoArgsConstructor
public class CostCategory extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    /**
     * Owning tenant, or null for a system-seeded default shared by every tenant.
     * Nullable on purpose — this is the flag that distinguishes the two.
     */
    @Column(name = "organization_id")
    private UUID organizationId;

    /**
     * Stable machine identifier, unique within its scope. The seeded codes match
     * the former EventCapability constants exactly so historical budget lines map
     * across one-to-one.
     */
    @Column(nullable = false, length = 60)
    private String code;

    @Column(name = "display_name", nullable = false, length = 120)
    private String displayName;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Display order on budget rollups; lower sorts first. */
    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    /**
     * Whether the category may still be assigned. Retired categories stay active
     * = false rather than being deleted, because historical budgets and approved
     * versions still report against them.
     */
    @Column(nullable = false)
    private boolean active = true;

    /** True when this row is a shared system default rather than a tenant's own. */
    public boolean isSystemDefault() {
        return organizationId == null;
    }
}
