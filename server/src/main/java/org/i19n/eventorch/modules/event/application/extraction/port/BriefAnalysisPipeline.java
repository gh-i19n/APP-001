package org.i19n.eventorch.modules.event.application.extraction.port;

import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;

import java.util.List;

public interface BriefAnalysisPipeline {

    BriefAnalysisResult analyze(BriefAnalysisRequest request);

    record BriefAnalysisRequest(String rawText, String sourceType) {}

    record BriefAnalysisResult(
        CorporateEventClassification classification,
        CorporateEventNormalization normalization,
        List<CorporateEventNormalization.AssumptionItem> assumptions,
        List<CorporateEventNormalization.ClarificationQuestionItem> clarificationQuestions
    ) {}
}
