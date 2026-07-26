package org.i19n.eventorch.modules.event.planning.domain.enums;

/** How a planner disposed of scope the catalog had no service for. */
public enum UncataloguedResolution {

    /** Still needs a decision. Blocks estimate acceptance. */
    UNRESOLVED,

    /**
     * Retired. Read-only, for drafts saved before 2026-07-26.
     *
     * <p>This pointed the item's money at a catalog service already on the
     * estimate. That was a category error: an uncatalogued item is scope, scope
     * becomes a service, and a service gets its own budget line. Interpretation
     * Services is not AV Production — funding it "by" AV Production merges two
     * distinct services into one line and erases the second one's identity.
     *
     * <p>It also lost the money outright. The mapped item imported carrying the
     * target service's slug as its reference, so once the real AV Production
     * line was imported the mapped item matched an existing reference and was
     * skipped as an already-imported duplicate.
     *
     * <p>An item still carrying this value counts as <em>unresolved</em>, so the
     * planner is asked again and assigns it a capability like any other. Nothing
     * is silently reinterpreted on their behalf, and the acceptance gate holds
     * the estimate until they decide.
     */
    MAPPED,

    /**
     * Accepted as a service for this event, with a lane and a cost heading.
     *
     * <p>The only resolution. "One-off" means not in the catalog, and therefore
     * not reusable across events — it does not mean lesser. It gets its own
     * budget line and its own service, exactly like a catalog service does.
     */
    ONE_OFF
}
