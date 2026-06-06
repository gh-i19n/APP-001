package org.i19n.eventorch.modules.event.application.extraction.export;

import org.i19n.eventorch.modules.event.application.extraction.model.BigIdea;

public record BigIdeaDocumentModel(
    String eventName,
    String eventCode,
    String dates,
    String venue,
    BigIdea bigIdea
) {}
