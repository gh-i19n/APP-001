package org.i19n.eventorch.modules.event.planning.infrastructure;

import jakarta.persistence.criteria.Predicate;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public final class EventSpecification {

    private EventSpecification() {}

    public static Specification<Event> build(UUID organizationId, EventStatus status, String search) {
        return build(organizationId, status, search, null);
    }

    /**
     * @param restrictToEventIds when non-null, limits results to these event IDs
     *     (membership scoping for non-admin users). Null means no restriction.
     */
    public static Specification<Event> build(
            UUID organizationId, EventStatus status, String search,
            Collection<UUID> restrictToEventIds) {
        return build(organizationId, status, search, restrictToEventIds, null);
    }

    /**
     * Adds an optional 5C current-stage filter. Current stage means the first
     * stage whose status is not COMPLETE, matching Event.currentStage().
     */
    public static Specification<Event> build(
            UUID organizationId, EventStatus status, String search,
            Collection<UUID> restrictToEventIds, EventStage currentStage) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            predicates.add(cb.equal(root.get("organizationId"), organizationId));

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (search != null && !search.isBlank()) {
                predicates.add(cb.like(
                    cb.lower(root.get("name")),
                    "%" + search.toLowerCase() + "%"
                ));
            }

            if (restrictToEventIds != null) {
                predicates.add(root.get("id").in(restrictToEventIds));
            }

            if (currentStage != null) {
                predicates.add(cb.notEqual(root.get("status"), EventStatus.CANCELLED));
                switch (currentStage) {
                    case CONCEPT -> predicates.add(cb.notEqual(
                        root.get("conceptStageStatus"), StageStatus.COMPLETE));
                    case COORDINATION -> {
                        predicates.add(cb.equal(root.get("conceptStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.notEqual(root.get("coordinationStageStatus"), StageStatus.COMPLETE));
                    }
                    case CONTROL -> {
                        predicates.add(cb.equal(root.get("conceptStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.equal(root.get("coordinationStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.notEqual(root.get("controlStageStatus"), StageStatus.COMPLETE));
                    }
                    case CULMINATION -> {
                        predicates.add(cb.equal(root.get("conceptStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.equal(root.get("coordinationStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.equal(root.get("controlStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.notEqual(root.get("culminationStageStatus"), StageStatus.COMPLETE));
                    }
                    case CLOSEOUT -> {
                        predicates.add(cb.equal(root.get("conceptStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.equal(root.get("coordinationStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.equal(root.get("controlStageStatus"), StageStatus.COMPLETE));
                        predicates.add(cb.equal(root.get("culminationStageStatus"), StageStatus.COMPLETE));
                    }
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
