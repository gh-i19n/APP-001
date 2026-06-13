package org.i19n.eventorch.modules.event.intake.application.extraction.port;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;

import java.util.List;

public interface BriefAnalysisPipeline {

    BriefAnalysisResult analyze(BriefAnalysisRequest request);

    record BriefAnalysisRequest(String rawText, String sourceType) {}

    record BriefAnalysisResult(
        CorporateEventClassification classification,
        CorporateEventNormalization normalization,
        List<CorporateEventNormalization.AssumptionItem> assumptions,
        List<CorporateEventNormalization.ClarificationQuestionItem> clarificationQuestions,
        List<BriefExtractionResult.ExtractedField> extractedFields
    ) {
        public BriefAnalysisResult(
            CorporateEventClassification classification,
            CorporateEventNormalization normalization,
            List<CorporateEventNormalization.AssumptionItem> assumptions,
            List<CorporateEventNormalization.ClarificationQuestionItem> clarificationQuestions
        ) {
            this(classification, normalization, assumptions, clarificationQuestions, List.of());
        }
    }
}
