package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetVersionPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BudgetVersionServiceTest {

    @Mock
    private BudgetPort budgetPort;
    @Mock
    private BudgetVersionPort budgetVersionPort;
    @Mock
    private ApprovalService approvalService;
    @Mock
    private ApprovalRepository approvalRepository;
    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private TenantContext tenantContext;

    @InjectMocks
    private BudgetVersionService service;

    private final UUID eventId = UUID.randomUUID();
    private final UUID organizationId = UUID.randomUUID();
    private final UUID budgetId = UUID.randomUUID();
    private Event event;
    private EventBudget budget;

    @BeforeEach
    void setUp() {
        event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);
        lenient().when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        lenient().when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));
        lenient().when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        lenient().when(budgetPort.findBudgetByEventId(eventId))
            .thenReturn(Optional.of(budget));
    }

    private Approval budgetApproval(ApprovalStatus status) {
        Approval approval = new Approval();
        approval.setId(UUID.randomUUID());
        approval.setEventId(eventId);
        approval.setSubjectType(ApprovalSubjectType.BUDGET);
        approval.setSubjectId(budgetId);
        approval.setStatus(status);
        approval.setSnapshotJson("{\"totalAmount\":50000}");
        approval.setDecidedAt(Instant.now());
        return approval;
    }

    @Test
    void grantedBudgetApprovalCapturesVersionAndLocksBudget() {
        budget.setLatestVersionNumber(1);
        Approval approval = budgetApproval(ApprovalStatus.APPROVED);
        when(approvalRepository.findById(approval.getId()))
            .thenReturn(Optional.of(approval));
        when(budgetVersionPort.findByEventBudgetId(budgetId)).thenReturn(List.of());
        when(budgetVersionPort.save(any())).thenAnswer(invocation -> {
            BudgetVersion version = invocation.getArgument(0);
            version.setId(UUID.randomUUID());
            return version;
        });

        service.captureApprovedVersion(approval.getId());

        ArgumentCaptor<BudgetVersion> versionCaptor =
            ArgumentCaptor.forClass(BudgetVersion.class);
        verify(budgetVersionPort).save(versionCaptor.capture());
        assertThat(versionCaptor.getValue().getVersionNumber()).isEqualTo(2);
        assertThat(versionCaptor.getValue().getSnapshotJson())
            .isEqualTo(approval.getSnapshotJson());
        assertThat(versionCaptor.getValue().getApprovalId()).isEqualTo(approval.getId());

        ArgumentCaptor<EventBudget> budgetCaptor =
            ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        assertThat(budgetCaptor.getValue().getStatus()).isEqualTo(BudgetStatus.LOCKED);
        assertThat(budgetCaptor.getValue().getLatestVersionNumber()).isEqualTo(2);
    }

    @Test
    void redeliveredApprovalEventDoesNotMintADuplicateVersion() {
        Approval approval = budgetApproval(ApprovalStatus.APPROVED);
        when(approvalRepository.findById(approval.getId()))
            .thenReturn(Optional.of(approval));
        BudgetVersion existing = new BudgetVersion();
        existing.setApprovalId(approval.getId());
        when(budgetVersionPort.findByEventBudgetId(budgetId))
            .thenReturn(List.of(existing));

        service.captureApprovedVersion(approval.getId());

        verify(budgetVersionPort, never()).save(any());
        verify(budgetPort, never()).saveBudget(any());
    }

    @Test
    void nonApprovedOrNonBudgetApprovalsAreIgnored() {
        Approval rejected = budgetApproval(ApprovalStatus.REJECTED);
        when(approvalRepository.findById(rejected.getId()))
            .thenReturn(Optional.of(rejected));

        service.captureApprovedVersion(rejected.getId());

        verify(budgetVersionPort, never()).save(any());
    }

    @Test
    void sendingRequiresNoPendingBudgetApproval() {
        when(approvalService.hasPendingApproval(eventId, ApprovalSubjectType.BUDGET))
            .thenReturn(true);

        assertThatThrownBy(() -> service.sendForApproval(eventId.toString(),
            new BudgetVersionService.SendForApprovalCommand(
                UUID.randomUUID(), null, null, null)))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("already out for review");
        verify(approvalService, never()).create(any(), any());
    }

    @Test
    void sendingALockedBudgetRequiresReopenFirst() {
        budget.setStatus(BudgetStatus.LOCKED);

        assertThatThrownBy(() -> service.sendForApproval(eventId.toString(),
            new BudgetVersionService.SendForApprovalCommand(
                UUID.randomUUID(), null, null, null)))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("reopen");
    }

    @Test
    void sendFreezesTheCurrentBudgetIntoTheApprovalSnapshot() {
        UUID contactId = UUID.randomUUID();
        budget.setCurrency("GBP");
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        Approval draft = budgetApproval(ApprovalStatus.DRAFT);
        when(approvalService.create(eq(eventId), any())).thenReturn(draft);
        when(approvalService.send(eq(eventId), eq(draft.getId()), any())).thenReturn(draft);

        service.sendForApproval(eventId.toString(),
            new BudgetVersionService.SendForApprovalCommand(contactId, null, null, null));

        ArgumentCaptor<String> snapshotCaptor = ArgumentCaptor.forClass(String.class);
        verify(approvalService).send(eq(eventId), eq(draft.getId()), snapshotCaptor.capture());
        assertThat(snapshotCaptor.getValue()).contains("\"currency\":\"GBP\"");
        ArgumentCaptor<ApprovalService.CreateApprovalCommand> createCaptor =
            ArgumentCaptor.forClass(ApprovalService.CreateApprovalCommand.class);
        verify(approvalService).create(eq(eventId), createCaptor.capture());
        assertThat(createCaptor.getValue().subjectType())
            .isEqualTo(ApprovalSubjectType.BUDGET);
        assertThat(createCaptor.getValue().subjectId()).isEqualTo(budgetId);
        assertThat(createCaptor.getValue().title()).isEqualTo("Event budget");
    }

    @Test
    void reopenUnlocksALockedBudget() {
        budget.setStatus(BudgetStatus.LOCKED);
        when(budgetPort.saveBudget(any()))
            .thenAnswer(invocation -> invocation.getArgument(0));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());

        BudgetService.BudgetWithLines result = service.reopen(eventId.toString());

        assertThat(result.budget().getStatus()).isEqualTo(BudgetStatus.ACTIVE);
    }

    @Test
    void reopenRejectsAnUnlockedBudget() {
        budget.setStatus(BudgetStatus.ACTIVE);

        assertThatThrownBy(() -> service.reopen(eventId.toString()))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("locked");
    }
}
