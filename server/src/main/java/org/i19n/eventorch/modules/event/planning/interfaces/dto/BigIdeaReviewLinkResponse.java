package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.UUID;
import java.util.List;

public record BigIdeaReviewLinkResponse(UUID batchId, int sentCount, List<String> failedRecipients) {}
