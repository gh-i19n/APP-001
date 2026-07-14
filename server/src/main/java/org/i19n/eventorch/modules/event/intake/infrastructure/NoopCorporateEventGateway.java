package org.i19n.eventorch.modules.event.intake.infrastructure;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.ObjectivePriorityDraft;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(
    name = "eventorch.plan-agent.ai.provider",
    havingValue = "deterministic",
    matchIfMissing = true
)
public class NoopCorporateEventGateway implements CorporateEventAIPort, BriefAnalysisPipeline {

    @Override
    public String providerName() {
        return "deterministic";
    }

    @Override
    public boolean available() {
        return false;
    }

    @Override
    public BriefExtractionResult extract(ExtractionPrompt prompt) {
        return BriefExtractionResult.empty();
    }

    @Override
    public CorporateEventClassification classify(ClassificationPrompt prompt) {
        return CorporateEventClassification.empty();
    }

    @Override
    public CorporateEventNormalization normalize(NormalizationPrompt prompt) {
        return CorporateEventNormalization.empty();
    }

    @Override
    public BigIdea generateBigIdea(BigIdeaPrompt prompt) {
        return null;
    }

    @Override
    public BigIdea regenerateBigIdeaSection(BigIdeaSectionPrompt prompt) {
        return null;
    }

    @Override
    public ObjectivePriorityDraft generateObjectivePriorities(ObjectivePrioritiesPrompt prompt) {
        return null;
    }

    @Override
    public BriefAnalysisResult analyze(BriefAnalysisRequest request) {
        return new BriefAnalysisResult(
            CorporateEventClassification.empty(),
            CorporateEventNormalization.empty(),
            java.util.List.of(),
            java.util.List.of()
        );
    }
}
