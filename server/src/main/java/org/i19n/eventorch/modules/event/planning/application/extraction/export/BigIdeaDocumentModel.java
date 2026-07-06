package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;

public record BigIdeaDocumentModel(
    String eventName,
    String eventCode,
    String dates,
    String venue,
    BigIdea bigIdea
) {}
