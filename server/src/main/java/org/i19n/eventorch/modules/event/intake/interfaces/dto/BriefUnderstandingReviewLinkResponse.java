package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import java.util.List;
import java.util.UUID;

public record BriefUnderstandingReviewLinkResponse(
    UUID batchId,
    int sentCount,
    List<String> failedRecipients
) {}
