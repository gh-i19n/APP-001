package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConceptAmendmentServiceTest {

    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private TenantContext tenantContext;
    @Mock
    private ConceptInternalReviewService conceptInternalReviewService;
    @Mock
    private EventImpactService eventImpactService;

    // A real ApplicationTime on a fixed clock: @InjectMocks passes spies to the
    // constructor too, so the lock timestamp the service writes is deterministic.
    @Spy
    private ApplicationTime applicationTime =
        new ApplicationTime(Clock.fixed(Instant.parse("2027-01-01T00:00:00Z"), ZoneOffset.UTC));

    @InjectMocks
    private ConceptAmendmentService service;

    private final UUID eventId = UUID.randomUUID();
    private final UUID organizationId = UUID.randomUUID();
    private Event event;

    @BeforeEach
    void setUp() {
        event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        lenient().when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        lenient().when(eventPort.saveEvent(any())).thenAnswer(i -> i.getArgument(0));
        lenient().when(eventImpactService.reopenImpactSummary(eventId))
            .thenReturn(new EventImpactService.ConceptReopenImpact(0, 0, java.math.BigDecimal.ZERO, 0));
    }

    @Test
    void lockOnApprovalSetsTheBaselineLockAndRecordsActivity() {
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));

        service.lockOnApproval(eventId);

        assertThat(event.isConceptLocked()).isTrue();
        verify(collaborationService).trackActivity(
            any(), any(), org.mockito.ArgumentMatchers.eq("CONCEPT_LOCKED"),
            any(), any(), any(), any(), any());
    }

    @Test
    void lockOnApprovalIsIdempotentForAnAlreadyLockedConcept() {
        Instant original = Instant.now().minusSeconds(3600);
        event.setConceptLockedAt(original);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));

        service.lockOnApproval(eventId);

        assertThat(event.getConceptLockedAt()).isEqualTo(original);
        verify(eventPort, never()).saveEvent(any());
    }

    @Test
    void reopenClearsTheLockAndRecordsActivity() {
        event.setConceptLockedAt(Instant.now());
        event.startStage(EventStage.CONCEPT);
        event.completeStage(EventStage.CONCEPT);
        when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));

        Event result = service.reopenForAmendment(eventId.toString(), "Client requested a venue change");

        assertThat(result.isConceptLocked()).isFalse();
        assertThat(result.getStageStatus(EventStage.CONCEPT))
            .isEqualTo(StageStatus.IN_PROGRESS);
        verify(collaborationService).trackActivity(
            any(), any(), org.mockito.ArgumentMatchers.eq("CONCEPT_REOPENED"),
            any(), any(), any(), any(),
            org.mockito.ArgumentMatchers.contains("Client requested a venue change"));
        verify(conceptInternalReviewService).supersedeOnReopen(eventId);
    }

    @Test
    void reopeningAnUnlockedConceptIsRejected() {
        // conceptLockedAt stays null (not locked).
        when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));

        assertThatThrownBy(() -> service.reopenForAmendment(eventId.toString(), "Some reason"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("not locked");
        verify(eventPort, never()).saveEvent(any());
    }

    @Test
    void reopeningWithoutAReasonIsRejected() {
        event.setConceptLockedAt(Instant.now());

        assertThatThrownBy(() -> service.reopenForAmendment(eventId.toString(), "  "))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("reason is required");
        verify(eventPort, never()).saveEvent(any());
    }
}
