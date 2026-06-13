package org.i19n.eventorch.modules.event.intake.application.extraction.model;

import java.math.BigDecimal;
import java.util.List;

public record BriefExtractionResult(
    String eventName,
    String hostOrganisation,
    String description,
    List<ExtractedField> fields,
    BigDecimal overallConfidence,
    List<String> rawFindings
) {

    public static BriefExtractionResult empty() {
        return new BriefExtractionResult(null, null, null, List.of(), null, List.of());
    }

    public boolean isEmpty() {
        return fields.isEmpty() && rawFindings.isEmpty();
    }

    public record ExtractedField(
        String fieldPath,
        String value,
        BigDecimal confidence,
        String sourceSection,
        String sourceText,
        boolean isInferred,
        boolean needsHumanReview,
        String phaseRequirement,
        String question,
        ExtractionStatus status,
        UpdateRecommendation recommendation
    ) {
        public ExtractedField {
            if (status == null) {
                status = isInferred ? ExtractionStatus.INFERRED
                    : (value != null && !value.isBlank()) ? ExtractionStatus.EXPLICIT
                    : ExtractionStatus.MISSING;
            }
            if (recommendation == null) {
                recommendation = needsHumanReview ? UpdateRecommendation.REQUIRE_CONFIRMATION
                    : isInferred ? UpdateRecommendation.REQUIRE_CONFIRMATION
                    : UpdateRecommendation.AUTO_APPLY;
            }
        }

        public ExtractedField(
            String fieldPath, String value, BigDecimal confidence,
            String sourceSection, String sourceText,
            boolean isInferred, boolean needsHumanReview,
            String phaseRequirement, String question
        ) {
            this(fieldPath, value, confidence, sourceSection, sourceText,
                isInferred, needsHumanReview, phaseRequirement, question,
                null, null);
        }

        public static ExtractedField explicitField(
            String fieldPath, String value, BigDecimal confidence,
            String sourceSection, String sourceText
        ) {
            return new ExtractedField(fieldPath, value, confidence,
                sourceSection, sourceText, false, false, null, null,
                ExtractionStatus.EXPLICIT, UpdateRecommendation.AUTO_APPLY);
        }

        public static ExtractedField inferredField(
            String fieldPath, String value, BigDecimal confidence,
            String sourceSection, String sourceText, boolean needsHumanReview,
            String phaseRequirement
        ) {
            return new ExtractedField(fieldPath, value, confidence,
                sourceSection, sourceText, true, needsHumanReview,
                phaseRequirement, null,
                ExtractionStatus.INFERRED,
                needsHumanReview ? UpdateRecommendation.REQUIRE_CONFIRMATION
                    : UpdateRecommendation.AUTO_APPLY);
        }

        public static ExtractedField ambiguousField(
            String fieldPath, String value, String sourceSection,
            String sourceText, String question
        ) {
            return new ExtractedField(fieldPath, value, null,
                sourceSection, sourceText, false, true, null, question,
                ExtractionStatus.AMBIGUOUS, UpdateRecommendation.CREATE_RESOLUTION_ITEM);
        }

        public static ExtractedField conflictingField(
            String fieldPath, String value, String sourceSection,
            String sourceText, String question
        ) {
            return new ExtractedField(fieldPath, value, null,
                sourceSection, sourceText, false, true, null, question,
                ExtractionStatus.CONFLICTING, UpdateRecommendation.CREATE_RESOLUTION_ITEM);
        }

        public static ExtractedField missingField(
            String fieldPath, String phaseRequirement, String question
        ) {
            return new ExtractedField(fieldPath, null, null,
                null, null, false, true, phaseRequirement, question,
                ExtractionStatus.MISSING, UpdateRecommendation.CREATE_RESOLUTION_ITEM);
        }

        public static ExtractedField invalidField(
            String fieldPath, String value, String sourceSection,
            String sourceText, String question
        ) {
            return new ExtractedField(fieldPath, value, null,
                sourceSection, sourceText, false, true, null, question,
                ExtractionStatus.INVALID, UpdateRecommendation.CREATE_RESOLUTION_ITEM);
        }
    }
}
