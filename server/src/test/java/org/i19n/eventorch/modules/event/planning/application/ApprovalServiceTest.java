package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApprovalServiceTest {

    @Mock
    private ApprovalRepository approvalRepository;

    @Mock
    private EventClientContactRepository clientContactRepository;

    @Mock
    private ExternalPortalAccessService externalPortalAccessService;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Mock
    private ConceptApprovalSnapshotService conceptApprovalSnapshotService;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private EventCollaborationService collaborationService;

    @Mock
    private ApprovalRequestEmailService approvalRequestEmailService;

    @Mock
    private BudgetEstimateService budgetEstimateService;

    private ApprovalService service;

    private ApprovalService newService() {
        return new ApprovalService(
            approvalRepository,
            clientContactRepository,
            externalPortalAccessService,
            eventPublisher,
            conceptApprovalSnapshotService,
            eventRepository,
            collaborationService,
            approvalRequestEmailService,
            budgetEstimateService
        );
    }

    @Test
    void recordDecisionNotifiesLeadPlanner() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID contactId = UUID.randomUUID();
        UUID leadPlannerId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Concept approval");
        approval.setRecipientContactId(contactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        Event event = new Event();
        event.setId(eventId);
        event.setLeadPlannerId(leadPlannerId);

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

        service.recordDecisionForRecipient(approvalId, contactId, "APPROVED", null);

        ArgumentCaptor<UUID> recipientCaptor = ArgumentCaptor.forClass(UUID.class);
        verify(collaborationService).notifyUser(
            eq(event),
            recipientCaptor.capture(),
            isNull(),
            eq("APPROVAL_DECIDED"),
            eq("Approval granted"),
            eq("Concept approval"),
            eq("APPROVAL"),
            eq(approvalId)
        );
        assertThat(recipientCaptor.getValue()).isEqualTo(leadPlannerId);
    }

    @Test
    void recordDecisionPublishesApprovalDecidedDomainEvent() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID contactId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Event budget");
        approval.setSubjectType(
            org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType.BUDGET);
        approval.setRecipientContactId(contactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.findById(eventId)).thenReturn(Optional.empty());

        service.recordDecisionForRecipient(approvalId, contactId, "APPROVED", null);

        // publishEvent fires twice: the realtime signal and the domain event.
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(eventPublisher, org.mockito.Mockito.atLeastOnce())
            .publishEvent(captor.capture());
        org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent decided =
            captor.getAllValues().stream()
                .filter(org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent.class::isInstance)
                .map(org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent.class::cast)
                .findFirst()
                .orElseThrow(() -> new AssertionError("ApprovalDecidedEvent was not published"));
        assertThat(decided.eventId()).isEqualTo(eventId);
        assertThat(decided.approvalId()).isEqualTo(approvalId);
        assertThat(decided.subjectType())
            .isEqualTo(org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType.BUDGET);
        assertThat(decided.decision()).isEqualTo("APPROVED");
    }

    @Test
    void recordDecisionAppendsCommentAndFallsBackToCreatedByWhenNoLeadPlanner() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID contactId = UUID.randomUUID();
        UUID createdBy = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Budget approval");
        approval.setRecipientContactId(contactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        Event event = new Event();
        event.setId(eventId);
        event.setCreatedBy(createdBy);

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

        service.recordDecisionForRecipient(approvalId, contactId, "CHANGES_REQUESTED", "Needs a bigger stage");

        verify(collaborationService).notifyUser(
            eq(event),
            eq(createdBy),
            isNull(),
            eq("APPROVAL_DECIDED"),
            eq("Changes requested"),
            eq("Budget approval — Needs a bigger stage"),
            eq("APPROVAL"),
            eq(approvalId)
        );
    }

    @Test
    void doesNotNotifyWhenEventCannotBeFound() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID contactId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Proposal approval");
        approval.setRecipientContactId(contactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.findById(eventId)).thenReturn(Optional.empty());

        service.recordDecisionForRecipient(approvalId, contactId, "REJECTED", null);

        verifyNoInteractions(collaborationService);
    }
}
