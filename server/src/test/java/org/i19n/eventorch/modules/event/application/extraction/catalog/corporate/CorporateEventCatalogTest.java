package org.i19n.eventorch.modules.event.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CorporateEventCatalogTest {

    private final CorporateEventCatalog catalog = new CorporateEventCatalog();

    @Test
    void eventTypeIsCorporate() {
        assertEquals(EventType.CORPORATE_EVENT, catalog.eventType());
    }

    @Test
    void baselineContainsEightSharedServices() {
        List<EventCatalogEntry> entries = catalog.requiredServices("BOARD_MEETING");
        Set<String> slugs = entries.stream().map(EventCatalogEntry::slug).collect(Collectors.toSet());
        assertTrue(slugs.contains("venue"));
        assertTrue(slugs.contains("catering"));
        assertTrue(slugs.contains("registration"));
        assertTrue(slugs.contains("av-production"));
        assertTrue(slugs.contains("branding-signage"));
        assertTrue(slugs.contains("event-tech"));
        assertTrue(slugs.contains("communications"));
        assertTrue(slugs.contains("insurance-compliance"));
    }
}
