package org.i19n.eventorch.modules.event.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.application.extraction.catalog.WorkstreamTemplate;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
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

    @Test
    void sharedWorkstreamsAlwaysReturned() {
        List<String> slugs = catalog.requiredWorkstreams("BOARD_MEETING")
            .stream().map(WorkstreamTemplate::slug).toList();
        assertTrue(slugs.contains("venue-and-space"));
        assertTrue(slugs.contains("programme-and-content"));
        assertTrue(slugs.contains("registration-and-delegates"));
        assertTrue(slugs.contains("catering-and-hospitality"));
        assertTrue(slugs.contains("av-production-and-tech"));
        assertTrue(slugs.contains("branding-print-signage"));
        assertTrue(slugs.contains("communications-and-marketing"));
        assertTrue(slugs.contains("travel-accommodation-transport"));
        assertTrue(slugs.contains("risk-compliance-sustainability"));
        assertTrue(slugs.contains("stakeholder-governance"));
        assertTrue(slugs.contains("budget-financial-control"));
        assertEquals(11, slugs.size());
    }

    @Test
    void productLaunchAddsTwoWorkstreams() {
        List<String> slugs = catalog.requiredWorkstreams("PRODUCT_LAUNCH")
            .stream().map(WorkstreamTemplate::slug).toList();
        assertTrue(slugs.contains("product-demo-messaging"));
        assertTrue(slugs.contains("media-pr"));
        assertEquals(11 + 2, slugs.size());
    }

    @Test
    void unknownSubtypeReturnsSharedWorkstreamsOnly() {
        List<WorkstreamTemplate> entries = catalog.requiredWorkstreams("UNKNOWN_SUBTYPE");
        assertEquals(11, entries.size());
    }

    @Test
    void productLaunchReturnsFourRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("PRODUCT_LAUNCH");
        assertEquals(4, risks.size());
    }

    @Test
    void boardMeetingReturnsThreeRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("BOARD_MEETING");
        assertEquals(3, risks.size());
    }

    @Test
    void unknownSubtypeReturnsNoRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("UNKNOWN_SUBTYPE");
        assertEquals(0, risks.size());
    }

    @Test
    void awardsGalaReturnsThreeRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("AWARDS_GALA");
        assertEquals(3, risks.size());
    }

    @Test
    void investorEventReturnsTwoRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("INVESTOR_EVENT");
        assertEquals(2, risks.size());
    }

    @Test
    void tradeShowExpoReturnsTwoRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("TRADE_SHOW_EXPO");
        assertEquals(2, risks.size());
    }

    @Test
    void corporateConferenceReturnsTwoRisks() {
        List<RiskTemplate> risks = catalog.defaultRisks("CORPORATE_CONFERENCE");
        assertEquals(2, risks.size());
    }

    @Test
    void accommodationAddedForMultiDayEvent() {
        CorporateEventNormalization n = normalizationWithDates(List.of("2026-09-18", "2026-09-19"));
        List<EventCatalogEntry> result = catalog.applyConditionals(
            catalog.requiredServices("PRODUCT_LAUNCH"), n);
        assertTrue(result.stream().anyMatch(e -> e.slug().equals("accommodation")));
    }

    @Test
    void accommodationNotAddedForSameDayEvent() {
        CorporateEventNormalization n = normalizationWithDates(List.of("2026-09-18"));
        List<EventCatalogEntry> result = catalog.applyConditionals(
            catalog.requiredServices("PRODUCT_LAUNCH"), n);
        assertTrue(result.stream().noneMatch(e -> e.slug().equals("accommodation")));
    }

    @Test
    void securityAddedForLargeAudience() {
        CorporateEventNormalization n = normalizationWithAttendance(450);
        List<EventCatalogEntry> result = catalog.applyConditionals(
            catalog.requiredServices("CORPORATE_CONFERENCE"), n);
        assertTrue(result.stream().anyMatch(e -> e.slug().equals("security")));
    }

    @Test
    void photographyAddedWhenBriefMentionsContentCapture() {
        CorporateEventNormalization n = normalizationWithQuestion("content capture");
        List<EventCatalogEntry> result = catalog.applyConditionals(
            catalog.requiredServices("PRODUCT_LAUNCH"), n);
        assertTrue(result.stream().anyMatch(e -> e.slug().equals("photography-videography")));
    }

    private CorporateEventNormalization normalizationWithDates(List<String> dates) {
        return new CorporateEventNormalization(
            new CorporateEventNormalization.EventIdentity(null, null, dates, null, "CORPORATE_EVENT", null),
            null, null, List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), List.of(), null);
    }

    private CorporateEventNormalization normalizationWithAttendance(int n) {
        return new CorporateEventNormalization(
            null, null,
            new CorporateEventNormalization.Audience(n, null, null, List.of(), null, null),
            List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), List.of(), null);
    }

    private CorporateEventNormalization normalizationWithQuestion(String text) {
        return new CorporateEventNormalization(
            null, null, null, List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(text), List.of(), null);
    }
}
