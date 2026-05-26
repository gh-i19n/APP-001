package org.i19n.eventorch.modules.event.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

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

    @Test
    void productLaunchAddsSixExtras() {
        List<String> slugs = catalog.requiredServices("PRODUCT_LAUNCH")
            .stream().map(EventCatalogEntry::slug).toList();
        assertTrue(slugs.contains("product-demo-station"));
        assertTrue(slugs.contains("reveal-film"));
        assertTrue(slugs.contains("media-press-pack"));
        assertTrue(slugs.contains("investor-briefings"));
        assertTrue(slugs.contains("lead-capture-pipeline"));
        assertTrue(slugs.contains("early-adopter-programme"));
        assertEquals(8 + 6, slugs.size());
    }

    @Test
    void boardMeetingAddsFourExtras() {
        List<String> slugs = catalog.requiredServices("BOARD_MEETING")
            .stream().map(EventCatalogEntry::slug).toList();
        assertTrue(slugs.contains("board-pack-distribution"));
        assertTrue(slugs.contains("minute-taking"));
        assertTrue(slugs.contains("confidentiality-controls"));
        assertTrue(slugs.contains("governance-documentation"));
        assertEquals(8 + 4, slugs.size());
    }

    @Test
    void tradeShowAddsSixExtras() {
        List<String> slugs = catalog.requiredServices("TRADE_SHOW_EXPO")
            .stream().map(EventCatalogEntry::slug).toList();
        assertTrue(slugs.contains("exhibitor-management"));
        assertTrue(slugs.contains("floor-plan-design"));
        assertEquals(8 + 6, slugs.size());
    }

    @Test
    void unknownSubtypeReturnsBaselineOnly() {
        List<EventCatalogEntry> entries = catalog.requiredServices("UNKNOWN_SUBTYPE");
        assertEquals(8, entries.size());
    }

    @ParameterizedTest
    @CsvSource({
        "CORPORATE_CONFERENCE, 12",
        "LEADERSHIP_SUMMIT, 12",
        "AWARDS_GALA, 13",
        "ANNUAL_GENERAL_MEETING, 13",
        "EXECUTIVE_RETREAT, 12",
        "TRAINING_WORKSHOP, 13",
        "SEMINAR, 11",
        "NETWORKING_EVENT, 11",
        "INVESTOR_EVENT, 13",
        "PRESS_BRIEFING, 13",
        "COMPANY_TOWN_HALL, 12",
        "TEAM_OFFSITE, 12",
        "CORPORATE_DINNER, 11",
        "RECRUITMENT_EVENT, 13",
        "CLIENT_APPRECIATION_EVENT, 12",
        "INTERNAL_STRATEGY_SESSION, 12"
    })
    void subtypeHasCorrectServiceCount(String subtypeName, int expectedCount) {
        List<EventCatalogEntry> entries = catalog.requiredServices(subtypeName);
        assertEquals(expectedCount, entries.size(),
            () -> subtypeName + " should have " + expectedCount + " services (8 baseline + extras)");
    }
}
