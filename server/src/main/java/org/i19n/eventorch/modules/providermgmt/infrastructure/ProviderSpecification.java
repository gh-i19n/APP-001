package org.i19n.eventorch.modules.providermgmt.infrastructure;

import jakarta.persistence.criteria.Predicate;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public final class ProviderSpecification {

    private ProviderSpecification() {}

    public static Specification<Provider> build(
        UUID organizationId,
        String search,
        ProviderCategory category,
        String eventType
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            predicates.add(cb.equal(root.get("organizationId"), organizationId));
            predicates.add(cb.isTrue(root.get("isActive")));

            if (search != null && !search.isBlank()) {
                predicates.add(cb.like(
                    cb.lower(root.get("name")),
                    "%" + search.toLowerCase() + "%"
                ));
            }

            if (category != null) {
                predicates.add(cb.equal(root.get("category"), category));
            }

            if (eventType != null && !eventType.isBlank()) {
                predicates.add(cb.like(
                    root.get("eventTypes"),
                    "%" + eventType + "%"
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
