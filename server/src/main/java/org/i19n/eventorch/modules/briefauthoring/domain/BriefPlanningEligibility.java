package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.Locale;
import java.util.regex.Pattern;

/** Conservative capability policy: ambiguous intentions remain exportable but cannot create a planning event. */
public record BriefPlanningEligibility(String status, String message) {
    private static final Pattern SOCIAL = Pattern.compile("\\b(wedding|birthday|funeral|private party|religious|festival|concert|community celebration|anniversary party)\\b");
    private static final Pattern CORPORATE = Pattern.compile("\\b(corporate|company|business conference|leadership summit|leadership retreat|executive retreat|product launch|annual general meeting|board meeting|training workshop|investor event|press briefing|team offsite|trade show|recruitment event|client appreciation|networking event|internal strategy)\\b");
    public static BriefPlanningEligibility evaluate(BriefContent content, String intent) {
        String text = (intent + " " + String.valueOf(content.supplied(BriefField.EVENT_KIND)) + " " + String.valueOf(content.supplied(BriefField.PURPOSE)))
            .toLowerCase(Locale.ROOT).replace('-', ' ');
        if (SOCIAL.matcher(text).find()) return new BriefPlanningEligibility("UNSUPPORTED", "Your brief is ready to edit or download. Eventorch planning currently supports corporate events.");
        if (CORPORATE.matcher(text).find()) return new BriefPlanningEligibility("SUPPORTED", "This brief can continue into Eventorch's corporate event planning workflow.");
        return new BriefPlanningEligibility("NEEDS_CLARIFICATION", "Is this a corporate event? Add the business purpose or a supported event kind before continuing into planning. You can still edit or download your brief.");
    }
}
