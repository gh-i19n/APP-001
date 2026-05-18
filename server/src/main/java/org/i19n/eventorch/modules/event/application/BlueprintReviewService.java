package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.exception.BlueprintReviewItemNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.domain.model.BlueprintReviewItem;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.infrastructure.BlueprintReviewItemRepository;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.shared.config.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BlueprintReviewService {

    private static final List<ReviewItemTemplate> TEMPLATES = List.of(
        new ReviewItemTemplate("All services assigned a provider", 0),
        new ReviewItemTemplate("All service dependencies are wired", 1),
        new ReviewItemTemplate("Budget covers all planned services", 2),
        new ReviewItemTemplate("Schedule dates are defined for all services", 3),
        new ReviewItemTemplate("No unassigned or blocked services", 4),
        new ReviewItemTemplate("Deliverables are defined for all services", 5),
        new ReviewItemTemplate("Provider contact details are verified", 6),
        new ReviewItemTemplate("Risk assessment reviewed", 7)
    );

    private final BlueprintReviewItemRepository reviewItemRepository;
    private final EventRepository eventRepository;
    private final TenantContext tenantContext;

    @Transactional
    public List<BlueprintReviewItem> getOrCreateReviewItems(UUID eventId) {
        findEventOrThrow(eventId);

        List<BlueprintReviewItem> existing = reviewItemRepository.findByEventIdOrderByDisplayOrderAsc(eventId);
        if (!existing.isEmpty()) {
            return existing;
        }

        List<BlueprintReviewItem> items = TEMPLATES.stream()
            .map(t -> {
                BlueprintReviewItem item = new BlueprintReviewItem();
                item.setEventId(eventId);
                item.setLabel(t.label);
                item.setDisplayOrder(t.displayOrder);
                item.setPassed(false);
                item.setDetail("");
                return item;
            })
            .toList();

        return reviewItemRepository.saveAll(items);
    }

    @Transactional
    public BlueprintReviewItem updateReviewItem(UUID eventId, UUID itemId, boolean passed, String detail) {
        BlueprintReviewItem item = reviewItemRepository.findByEventIdAndId(eventId, itemId)
            .orElseThrow(() -> new BlueprintReviewItemNotFoundException(itemId));

        item.setPassed(passed);
        item.setDetail(detail != null ? detail : "");
        item.setCheckedAt(Instant.now());

        return reviewItemRepository.save(item);
    }

    private Event findEventOrThrow(UUID eventId) {
        return eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
    }

    private static final class ReviewItemTemplate {

        private final String label;
        private final int displayOrder;

        private ReviewItemTemplate(String label, int displayOrder) {
            this.label = label;
            this.displayOrder = displayOrder;
        }
    }
}
