package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.ApprovalRecipient;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRecipientRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
    private ApprovalRecipientRepository recipientRepository;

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
    private CommercialGuardrailService commercialGuardrailService;

    @Mock
    private ConceptInternalReviewService conceptInternalReviewService;

    @Mock
    private StageReadinessService stageReadinessService;

    @Mock
    private ConceptBaselineService conceptBaselineService;

    @Mock
    private ConceptAmendmentService conceptAmendmentService;

    // Fixtures below set sentAt/expiresAt from Instant.now(), so the service
    // reads the real UTC clock too; a fixed clock would make them look expired.
    private final ApplicationTime applicationTime = ApplicationTime.systemUtc();

    private ApprovalService service;

    private ApprovalService newService() {
        return new ApprovalService(
                applicationTime, approvalRepository,
                recipientRepository,
                clientContactRepository,
                externalPortalAccessService,
                eventPublisher,
                conceptApprovalSnapshotService,
                eventRepository,
                collaborationService,
                approvalRequestEmailService,
                commercialGuardrailService,
                conceptInternalReviewService,
                stageReadinessService, conceptBaselineService, conceptAmendmentService);
    }

    private Approval conceptDraft(UUID eventId) {
        Approval approval = new Approval();
        approval.setId(UUID.randomUUID());
        approval.setEventId(eventId);
        approval.setSubjectType(ApprovalSubjectType.EVENT_PLAN);
        approval.setTitle("Concept approval");
        approval.setRequestedBy(UUID.randomUUID());
        approval.setRecipientContactId(UUID.randomUUID());
        approval.setRecipientName("Client reviewer");
        approval.setRecipientEmail("client@example.com");
        return approval;
    }

    @Test
    void conceptSendIsBlockedByCanonicalPreSubmissionReadiness() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        Approval draft = conceptDraft(eventId);
        when(approvalRepository.findById(draft.getId())).thenReturn(Optional.of(draft));
        // Concept mutations re-read the approval under a row lock after locking the event.
        when(approvalRepository.findByIdForUpdate(draft.getId())).thenReturn(Optional.of(draft));
        when(commercialGuardrailService.isConfirmed(eventId)).thenReturn(true);
        when(conceptInternalReviewService.isApproved(eventId)).thenReturn(true);
        when(stageReadinessService.conceptSubmissionBlockers(eventId))
                .thenReturn(List.of("Brief Understanding confirmed", "Big Idea approved"));

        assertThatThrownBy(() -> service.send(eventId, draft.getId(), "ignored"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Brief Understanding confirmed")
                .hasMessageContaining("Big Idea approved");

        verifyNoInteractions(conceptApprovalSnapshotService);
    }

    @Test
    void conceptSendFreezesTheAuthoritativeCurrentPackageAfterAllGatesPass() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        Approval draft = conceptDraft(eventId);
        when(approvalRepository.findById(draft.getId())).thenReturn(Optional.of(draft));
        // Concept mutations re-read the approval under a row lock after locking the event.
        when(approvalRepository.findByIdForUpdate(draft.getId())).thenReturn(Optional.of(draft));
        when(commercialGuardrailService.isConfirmed(eventId)).thenReturn(true);
        when(conceptInternalReviewService.isApproved(eventId)).thenReturn(true);
        when(stageReadinessService.conceptSubmissionBlockers(eventId)).thenReturn(List.of());
        when(conceptApprovalSnapshotService.buildSnapshotJson(eventId))
                .thenReturn("{\"authoritative\":true}");
        when(approvalRepository.save(draft)).thenReturn(draft);
        when(recipientRepository.findByApprovalIdOrderByCreatedAtAsc(draft.getId()))
                .thenReturn(List.of());

        Approval sent = service.send(eventId, draft.getId(), "{\"browser\":true}");

        assertThat(sent.getStatus()).isEqualTo(ApprovalStatus.SENT);
        assertThat(sent.getSnapshotJson()).isEqualTo("{\"authoritative\":true}");
    }

    @Test
    void approvalMutationRejectsAnApprovalFromAnotherEvent() {
        service = newService();
        Approval draft = conceptDraft(UUID.randomUUID());
        when(approvalRepository.findById(draft.getId())).thenReturn(Optional.of(draft));
        // Concept mutations re-read the approval under a row lock after locking the event.
        when(approvalRepository.findByIdForUpdate(draft.getId())).thenReturn(Optional.of(draft));

        assertThatThrownBy(() -> service.withdraw(UUID.randomUUID(), draft.getId()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("does not belong");
    }

    /**
     * Stubs the single-recipient row every decision test needs to reach the notify
     * logic.
     */
    private void stubSoleRecipient(UUID approvalId, UUID contactId) {
        ApprovalRecipient recipient = new ApprovalRecipient();
        recipient.setId(UUID.randomUUID());
        recipient.setApprovalId(approvalId);
        recipient.setContactId(contactId);
        recipient.setName("Recipient");
        recipient.setEmail("recipient@example.com");
        recipient.setPrimary(true);
        when(recipientRepository.findByApprovalIdAndContactId(approvalId, contactId))
                .thenReturn(Optional.of(recipient));
        // Only consulted when the decision is APPROVED (to check whether every
        // recipient has now approved) — lenient so REJECTED/CHANGES_REQUESTED
        // tests, which short-circuit past this check, don't trip strict stubbing.
        org.mockito.Mockito.lenient().when(recipientRepository.findByApprovalIdOrderByCreatedAtAsc(approvalId))
                .thenReturn(java.util.List.of(recipient));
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

        stubSoleRecipient(approvalId, contactId);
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
                eq(approvalId));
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

        stubSoleRecipient(approvalId, contactId);
        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.findById(eventId)).thenReturn(Optional.empty());

        service.recordDecisionForRecipient(approvalId, contactId, "APPROVED", null);

        // publishEvent fires twice: the realtime signal and the domain event.
        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        verify(eventPublisher, org.mockito.Mockito.atLeastOnce())
                .publishEvent(captor.capture());
        org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent decided = captor.getAllValues()
                .stream()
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

        stubSoleRecipient(approvalId, contactId);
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
                eq(approvalId));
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

        stubSoleRecipient(approvalId, contactId);
        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(eventRepository.findById(eventId)).thenReturn(Optional.empty());

        service.recordDecisionForRecipient(approvalId, contactId, "REJECTED", null);

        verifyNoInteractions(collaborationService);
    }

    @Test
    void oneRecipientApprovingLeavesTheApprovalSentWhileOthersArePending() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID firstContactId = UUID.randomUUID();
        UUID secondContactId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Concept approval");
        approval.setRecipientContactId(firstContactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        ApprovalRecipient first = new ApprovalRecipient();
        first.setApprovalId(approvalId);
        first.setContactId(firstContactId);
        first.setName("First Approver");
        first.setPrimary(true);
        ApprovalRecipient second = new ApprovalRecipient();
        second.setApprovalId(approvalId);
        second.setContactId(secondContactId);
        second.setName("Second Approver");

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(recipientRepository.findByApprovalIdAndContactId(approvalId, firstContactId))
                .thenReturn(Optional.of(first));
        when(recipientRepository.findByApprovalIdOrderByCreatedAtAsc(approvalId))
                .thenReturn(java.util.List.of(first, second));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(new Event()));

        Approval result = service.recordDecisionForRecipient(approvalId, firstContactId, "APPROVED", null);

        assertThat(result.getStatus()).isEqualTo(ApprovalStatus.SENT);
        assertThat(first.getDecision()).isEqualTo("APPROVED");
        verify(approvalRepository, org.mockito.Mockito.never()).save(any(Approval.class));
        verify(collaborationService).notifyUser(
                any(), any(), isNull(), eq("APPROVAL_PARTIAL_DECISION"), any(), any(), any(), any());
        // A realtime UI refresh fires, but the settlement-only domain event must not.
        verify(eventPublisher, org.mockito.Mockito.never())
                .publishEvent(org.mockito.ArgumentMatchers.isA(
                        org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent.class));
    }

    @Test
    void theLastRecipientApprovingSettlesTheWholeApprovalAsApproved() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID firstContactId = UUID.randomUUID();
        UUID secondContactId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Concept approval");
        approval.setRecipientContactId(firstContactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        ApprovalRecipient first = new ApprovalRecipient();
        first.setApprovalId(approvalId);
        first.setContactId(firstContactId);
        first.setDecision("APPROVED");
        first.setDecidedAt(Instant.now().minusSeconds(60));
        first.setPrimary(true);
        ApprovalRecipient second = new ApprovalRecipient();
        second.setApprovalId(approvalId);
        second.setContactId(secondContactId);
        second.setName("Second Approver");

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(recipientRepository.findByApprovalIdAndContactId(approvalId, secondContactId))
                .thenReturn(Optional.of(second));
        when(recipientRepository.findByApprovalIdOrderByCreatedAtAsc(approvalId))
                .thenReturn(java.util.List.of(first, second));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(new Event()));

        Approval result = service.recordDecisionForRecipient(approvalId, secondContactId, "APPROVED", null);

        assertThat(result.getStatus()).isEqualTo(ApprovalStatus.APPROVED);
        verify(collaborationService).notifyUser(
                any(), any(), isNull(), eq("APPROVAL_DECIDED"), any(), any(), any(), any());
    }

    @Test
    void aSingleRecipientRejectingSettlesImmediatelyEvenWithOthersStillPending() {
        service = newService();
        UUID eventId = UUID.randomUUID();
        UUID approvalId = UUID.randomUUID();
        UUID firstContactId = UUID.randomUUID();
        // UUID secondContactId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setEventId(eventId);
        approval.setTitle("Concept approval");
        approval.setRecipientContactId(firstContactId);
        approval.setStatus(ApprovalStatus.SENT);
        approval.setSentAt(Instant.now());
        approval.setExpiresAt(Instant.now().plusSeconds(3600));

        ApprovalRecipient first = new ApprovalRecipient();
        first.setApprovalId(approvalId);
        first.setContactId(firstContactId);
        first.setPrimary(true);

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(approvalRepository.save(any(Approval.class))).thenAnswer(inv -> inv.getArgument(0));
        when(recipientRepository.findByApprovalIdAndContactId(approvalId, firstContactId))
                .thenReturn(Optional.of(first));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(new Event()));

        Approval result = service.recordDecisionForRecipient(approvalId, firstContactId, "REJECTED", null);

        assertThat(result.getStatus()).isEqualTo(ApprovalStatus.REJECTED);
        // Fail-fast: settling doesn't need to know whether the second recipient
        // ever decided, so that lookup is never even made.
        verify(recipientRepository, org.mockito.Mockito.never()).findByApprovalIdOrderByCreatedAtAsc(any());
    }

    @Test
    void aRecipientWhoAlreadyDecidedCannotDecideAgain() {
        service = newService();
        UUID approvalId = UUID.randomUUID();
        UUID contactId = UUID.randomUUID();

        Approval approval = new Approval();
        approval.setId(approvalId);
        approval.setStatus(ApprovalStatus.SENT);

        ApprovalRecipient recipient = new ApprovalRecipient();
        recipient.setApprovalId(approvalId);
        recipient.setContactId(contactId);
        recipient.setDecision("APPROVED");
        recipient.setDecidedAt(Instant.now());

        when(approvalRepository.findById(approvalId)).thenReturn(Optional.of(approval));
        when(recipientRepository.findByApprovalIdAndContactId(approvalId, contactId))
                .thenReturn(Optional.of(recipient));

        org.assertj.core.api.Assertions
                .assertThatThrownBy(() -> service.recordDecisionForRecipient(approvalId, contactId, "APPROVED", null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already been recorded");
    }
}
