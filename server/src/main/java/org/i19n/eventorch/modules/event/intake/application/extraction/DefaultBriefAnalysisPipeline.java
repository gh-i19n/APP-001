package org.i19n.eventorch.modules.event.intake.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.*;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DefaultBriefAnalysisPipeline implements BriefAnalysisPipeline {
    private final CorporateEventAIPort provider;
    public BriefAnalysisResult analyze(BriefAnalysisRequest request) {
        if (!provider.available()) throw new BriefAnalysisFailure("PROVIDER_UNAVAILABLE","Brief analysis is unavailable. Your source is saved; retry when the provider is available.",true);
        var extraction=provider.extract(new CorporateEventAIPort.ExtractionPrompt(request.rawText(),request.sourceType()));
        if (extraction==null || extraction.fields()==null || extraction.fields().isEmpty())
            throw new BriefAnalysisFailure("EMPTY_EXTRACTION","No facts were extracted. Retry or provide a clearer source document.",true);
        var classification=provider.classify(new CorporateEventAIPort.ClassificationPrompt(request.rawText(),extraction));
        if (classification==null) throw new BriefAnalysisFailure("CLASSIFICATION_FAILED","We could not identify the event type. Please retry.",true);
        if (!classification.isCorporateEvent()) throw new BriefAnalysisFailure("UNSUPPORTED","This brief does not describe a supported corporate event.",false);
        CorporateEventNormalization normalized;
        List<CorporateEventNormalization.AssumptionItem> assumptions = new ArrayList<>();
        try {
            normalized=provider.normalize(new CorporateEventAIPort.NormalizationPrompt(request.rawText(),extraction,classification));
            if (normalized == null) throw new BriefAnalysisFailure("NORMALIZATION_FAILED","The brief summary could not be prepared. Please retry.",true);
            if (normalized.assumptions() != null) assumptions.addAll(normalized.assumptions());
        } catch (RuntimeException failure) {
            if (extraction.fields() == null || extraction.fields().isEmpty()) throw failure;
            log.warn("Brief normalization unavailable after source extraction; continuing with extracted facts. cause={}",
                failure.getClass().getSimpleName());
            normalized = CorporateEventNormalization.empty();
            assumptions.add(new CorporateEventNormalization.AssumptionItem(
                "The event summary could not be fully prepared. Review the source-backed event details below.",
                "Some extracted details were available, but the full summary could not be generated.", false));
        }
        return new BriefAnalysisResult(classification,normalized,assumptions,List.of(),extraction.fields());
    }
}
