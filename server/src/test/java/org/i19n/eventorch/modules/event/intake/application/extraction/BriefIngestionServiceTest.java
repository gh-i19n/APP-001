package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.EventProjectionService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.planning.application.EventDocumentService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.planning.application.planning.SystemRulePlanningIssueService;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BriefIngestionServiceTest {

    @Mock private BriefAnalysisPipeline briefAnalysisPipeline;
    @Mock private BriefDocumentRepository documentRepository;
    @Mock private BriefAnalysisRepository analysisRepository;
    @Mock private CorporateEventPlanRepository planRepository;
    @Mock private EventRepository eventRepository;
    @Mock private PlannerAssumptionRepository assumptionRepository;
    @Mock private BriefUnderstandingService briefUnderstandingService;
    @Mock private SystemRulePlanningIssueService systemRulePlanningIssueService;
    @Mock private EventProjectionService eventProjectionService;
    @Mock private PlanningIssueRepository planningIssueRepository;
    @Mock private PlanningIssueAnswerSchemaFactory planningIssueAnswerSchemaFactory;
    @Mock private EventDocumentService eventDocumentService;

    private BriefIngestionService newService() {
        return new BriefIngestionService(
            briefAnalysisPipeline,
            documentRepository,
            analysisRepository,
            planRepository,
            eventRepository,
            assumptionRepository,
            briefUnderstandingService,
            systemRulePlanningIssueService,
            eventProjectionService,
            planningIssueRepository,
            planningIssueAnswerSchemaFactory,
            eventDocumentService,
            new BriefDateNormalizer()
        );
    }

    private void stubHappyPath(UUID eventId, UUID userId) {
        when(documentRepository.countByEventId(eventId)).thenReturn(0L);
        when(documentRepository.save(any(BriefDocument.class)))
            .thenAnswer(inv -> inv.getArgument(0));
        when(briefAnalysisPipeline.analyze(any())).thenReturn(
            new BriefAnalysisPipeline.BriefAnalysisResult(
                CorporateEventClassification.empty(),
                org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.empty(),
                List.of(),
                List.of()
            ));
        when(analysisRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)).thenReturn(Optional.empty());
        when(planRepository.save(any(CorporateEventPlan.class))).thenAnswer(inv -> {
            CorporateEventPlan plan = inv.getArgument(0);
            if (plan.getId() == null) plan.setId(UUID.randomUUID());
            plan.setStatus(EventPlanStatus.DRAFT);
            return plan;
        });
        when(eventRepository.findById(eventId)).thenReturn(Optional.empty());
    }

    @Test
    void ingestStoresTheUploadedFileAndLinksItToTheBriefDocument() {
        BriefIngestionService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID storedDocumentId = UUID.randomUUID();

        stubHappyPath(eventId, userId);

        EventDocument storedDocument = new EventDocument();
        storedDocument.setId(storedDocumentId);
        when(eventDocumentService.storeDocument(
            eq(eventId), eq("BRIEF_SOURCE"), eq("brief.pdf"), eq("application/pdf"), any(byte[].class), eq(userId),
            eq("Some brief text")
        )).thenReturn(storedDocument);

        byte[] content = "%PDF-1.4 test".getBytes();
        service.ingest(
            eventId, orgId, userId, "Some brief text", "UPLOADED",
            new BriefIngestionService.UploadedFile("brief.pdf", "application/pdf", content)
        );

        verify(eventDocumentService).storeDocument(
            eq(eventId), eq("BRIEF_SOURCE"), eq("brief.pdf"), eq("application/pdf"), eq(content), eq(userId),
            eq("Some brief text")
        );

        ArgumentCaptor<BriefDocument> savedDocument = ArgumentCaptor.forClass(BriefDocument.class);
        verify(documentRepository).save(savedDocument.capture());
        assertThat(savedDocument.getValue().getDocumentId()).isEqualTo(storedDocumentId);
    }

    @Test
    void ingestDoesNotStoreAnythingWhenNoFileWasUploaded() {
        BriefIngestionService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();

        stubHappyPath(eventId, userId);

        service.ingest(eventId, orgId, userId, "Pasted brief text", "PASTED", null);

        verify(eventDocumentService, never()).storeDocument(
            any(), any(), any(), any(), any(), any(), any()
        );
        ArgumentCaptor<BriefDocument> savedDocument = ArgumentCaptor.forClass(BriefDocument.class);
        verify(documentRepository).save(savedDocument.capture());
        assertThat(savedDocument.getValue().getDocumentId()).isNull();
    }

    @Test
    void ingestCanonicalizesExplicitAiDateBeforeProjectingToTheEventProfile() {
        BriefIngestionService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();

        when(documentRepository.countByEventId(eventId)).thenReturn(0L);
        when(documentRepository.save(any(BriefDocument.class)))
            .thenAnswer(inv -> inv.getArgument(0));
        when(analysisRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)).thenReturn(Optional.empty());
        when(planRepository.save(any(CorporateEventPlan.class))).thenAnswer(inv -> {
            CorporateEventPlan plan = inv.getArgument(0);
            if (plan.getId() == null) plan.setId(UUID.randomUUID());
            return plan;
        });

        Event event = new Event();
        event.setId(eventId);
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(eventProjectionService.apply(
            eq(event),
            any(),
            eq(EventProjectionService.ProjectionMode.AUTHORITATIVE)
        )).thenReturn(new EventProjectionService.ProjectionResult(List.of(), List.of(), List.of()));

        when(briefAnalysisPipeline.analyze(any())).thenReturn(
            new BriefAnalysisPipeline.BriefAnalysisResult(
                CorporateEventClassification.empty(),
                CorporateEventNormalization.empty(),
                List.of(),
                List.of(),
                List.of(new BriefExtractionResult.ExtractedField(
                    "eventIdentity.dates",
                    "[\"2027-09-15\"]",
                    new BigDecimal("0.96"),
                    "Event Overview",
                    "Event Date: 15 September 2027",
                    false,
                    true,
                    "PLANNING",
                    null
                ))
            ));

        service.ingest(eventId, orgId, userId,
            "Event Date: 15 September 2027", "PASTED", null);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<BriefExtractionResult.ExtractedField>> projectedFields =
            ArgumentCaptor.forClass(List.class);
        verify(eventProjectionService).apply(
            eq(event),
            projectedFields.capture(),
            eq(EventProjectionService.ProjectionMode.AUTHORITATIVE)
        );

        assertThat(projectedFields.getValue())
            .anySatisfy(field -> {
                assertThat(field.fieldPath()).isEqualTo("startDate");
                assertThat(field.value()).isEqualTo("2027-09-15");
                assertThat(field.recommendation()).isEqualTo(
                    org.i19n.eventorch.modules.event.intake.application.extraction.model.UpdateRecommendation.AUTO_APPLY
                );
            });
    }
}
