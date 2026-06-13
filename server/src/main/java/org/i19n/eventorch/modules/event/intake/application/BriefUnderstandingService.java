package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingVersionRepository;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BriefUnderstandingService {

    private final BriefUnderstandingRepository understandingRepository;
    private final BriefUnderstandingVersionRepository versionRepository;
    private final BriefUnderstandingAnswerMergeService answerMergeService;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public BriefUnderstandingResponse createOrReplaceDraft(
        UUID planId,
        UUID eventId,
        UUID sourceDocumentId,
        CorporateEventNormalization normalization,
        UUID userId
    ) {
        BriefUnderstanding understanding = understandingRepository.findByPlanId(planId)
            .orElseGet(BriefUnderstanding::new);

        if (understanding.getId() == null) {
            understanding.setPlanId(planId);
            understanding.setEventId(eventId);
            understanding.setCreatedBy(userId);
        }

        understanding.setCurrentDocumentId(sourceDocumentId);
        understanding.setDraftJson(serialize(normalization));
        understanding.setStatus(BriefUnderstandingStatus.DRAFT);
        understanding.setConfirmedBy(null);
        understanding.setConfirmedAt(null);

        return response(understandingRepository.save(understanding));
    }

    @Transactional(readOnly = true)
    public BriefUnderstandingResponse get(UUID planId) {
        return understandingRepository.findByPlanId(planId)
            .map(this::response)
            .orElse(null);
    }

    @Transactional
    public BriefUnderstandingResponse confirm(UUID planId, UUID userId) {
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (understanding.getStatus() == BriefUnderstandingStatus.CONFIRMED) {
            return response(understanding);
        }

        CorporateEventNormalization normalization = deserialize(understanding.getDraftJson());
        CorporateEventNormalization merged = answerMergeService.mergeResolvedAnswers(
            understanding.getEventId(),
            normalization
        );

        Instant confirmedAt = Instant.now();
        int versionNumber = understanding.getLatestVersionNumber() + 1;

        BriefUnderstandingVersion version = new BriefUnderstandingVersion();
        version.setUnderstandingId(understanding.getId());
        version.setSourceDocumentId(understanding.getCurrentDocumentId());
        version.setVersionNumber(versionNumber);
        version.setSnapshotJson(serialize(merged));
        version.setConfirmedBy(userId);
        version.setConfirmedAt(confirmedAt);
        versionRepository.save(version);

        understanding.setStatus(BriefUnderstandingStatus.CONFIRMED);
        understanding.setLatestVersionNumber(versionNumber);
        understanding.setLatestConfirmedVersionId(version.getId());
        understanding.setConfirmedBy(userId);
        understanding.setConfirmedAt(confirmedAt);

        return response(understandingRepository.save(understanding));
    }

    @Transactional
    public BriefUnderstandingResponse markUnderReview(UUID planId) {
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (understanding.getStatus() == BriefUnderstandingStatus.CONFIRMED) {
            throw new IllegalStateException(
                "The Understanding of the Brief has already been confirmed."
            );
        }
        understanding.setStatus(BriefUnderstandingStatus.UNDER_REVIEW);
        return response(understandingRepository.save(understanding));
    }

    @Transactional
    public BriefUnderstandingResponse markChangesRequested(UUID planId) {
        BriefUnderstanding understanding = requireUnderstanding(planId);
        understanding.setStatus(BriefUnderstandingStatus.CHANGES_REQUESTED);
        return response(understandingRepository.save(understanding));
    }

    @Transactional
    public BriefUnderstandingResponse confirmReviewedSnapshot(
        UUID planId,
        String snapshotJson,
        UUID userId
    ) {
        BriefUnderstanding understanding = requireUnderstanding(planId);
        if (!understanding.getDraftJson().equals(snapshotJson)) {
            throw new IllegalStateException(
                "The brief understanding changed after this review was sent. Send the latest version for review."
            );
        }
        return confirm(planId, userId);
    }

    @Transactional(readOnly = true)
    public String getDraftJson(UUID planId) {
        return requireUnderstanding(planId).getDraftJson();
    }

    public CorporateEventNormalization deserializeSnapshot(String snapshotJson) {
        return deserialize(snapshotJson);
    }

    @Transactional(readOnly = true)
    public boolean exists(UUID planId) {
        return understandingRepository.findByPlanId(planId).isPresent();
    }

    @Transactional(readOnly = true)
    public Optional<CorporateEventNormalization> confirmedNormalization(UUID planId) {
        Optional<BriefUnderstanding> optional = understandingRepository.findByPlanId(planId);
        if (optional.isEmpty()) {
            return Optional.empty();
        }

        BriefUnderstanding understanding = optional.get();
        if (understanding.getStatus() != BriefUnderstandingStatus.CONFIRMED
            || understanding.getLatestConfirmedVersionId() == null) {
            throw new IllegalStateException(
                "Confirm the Understanding of the Brief before generating the Big Idea."
            );
        }

        BriefUnderstandingVersion version = versionRepository
            .findById(understanding.getLatestConfirmedVersionId())
            .orElseThrow(() -> new IllegalStateException(
                "The confirmed Understanding version could not be found."
            ));
        return Optional.of(deserialize(version.getSnapshotJson()));
    }

    private BriefUnderstanding requireUnderstanding(UUID planId) {
        return understandingRepository.findByPlanId(planId)
            .orElseThrow(() -> new NoSuchElementException(
                "Understanding of the Brief not found for plan: " + planId
            ));
    }

    private BriefUnderstandingResponse response(BriefUnderstanding understanding) {
        return BriefUnderstandingResponse.from(
            understanding,
            deserialize(understanding.getDraftJson())
        );
    }

    private String serialize(CorporateEventNormalization normalization) {
        try {
            return objectMapper.writeValueAsString(
                normalization != null ? normalization : CorporateEventNormalization.empty()
            );
        } catch (Exception exception) {
            throw new IllegalStateException(
                "Failed to store the Understanding of the Brief.",
                exception
            );
        }
    }

    private CorporateEventNormalization deserialize(String json) {
        try {
            return objectMapper.readValue(json, CorporateEventNormalization.class);
        } catch (Exception exception) {
            throw new IllegalStateException(
                "Failed to read the Understanding of the Brief.",
                exception
            );
        }
    }
}
