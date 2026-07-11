package org.i19n.eventorch.modules.event.planning.application.collaboration;

import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.OptimisticLockingFailureException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EventCollaborationWorkItemTest {

    private final ConversationPort conversationPort = mock(ConversationPort.class);
    private final WorkItemPort workItemPort = mock(WorkItemPort.class);
    private final WorkCommentPort commentPort = mock(WorkCommentPort.class);
    private final ActivityEntryPort activityPort = mock(ActivityEntryPort.class);
    private final UserNotificationPort notificationPort = mock(UserNotificationPort.class);

    private final org.springframework.context.ApplicationEventPublisher eventPublisher =
        mock(org.springframework.context.ApplicationEventPublisher.class);

    private final EventCollaborationService service = new EventCollaborationService(
        conversationPort, workItemPort, commentPort, activityPort, notificationPort,
        eventPublisher
    );

    private final UUID organizationId = UUID.randomUUID();
    private Event event;

    @BeforeEach
    void setUp() {
        event = new Event();
        event.setId(UUID.randomUUID());
        event.setOrganizationId(organizationId);
        event.setName("NVIDIA Enterprise AI Innovation Launch 2027");

        when(conversationPort.findByOrganizationIdAndContextTypeAndContextId(
            any(), any(), any())).thenReturn(Optional.empty());
        when(conversationPort.saveConversation(any())).thenAnswer(invocation -> {
            Conversation conversation = invocation.getArgument(0);
            return conversation;
        });
        when(workItemPort.saveWorkItem(any()))
            .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createsStageScopedAdHocWorkAndNotifiesTheAssignee() {
        UUID assignee = UUID.randomUUID();
        UUID actor = UUID.randomUUID();

        WorkItem created = service.createWorkItem(
            event, actor, "Collect venue sign-off", "Closeout acceptance",
            "closeout", assignee, LocalDate.now().plusDays(7), "high"
        );

        assertThat(created.getContextType()).isEqualTo("AD_HOC");
        assertThat(created.getStage()).isEqualTo("CLOSEOUT");
        assertThat(created.getStatus()).isEqualTo("OPEN");
        assertThat(created.getPriority()).isEqualTo("HIGH");
        assertThat(created.getAssignedTo()).isEqualTo(assignee);
        assertThat(created.getReportedBy()).isEqualTo(actor);

        ArgumentCaptor<UserNotification> notification =
            ArgumentCaptor.forClass(UserNotification.class);
        verify(notificationPort).saveNotification(notification.capture());
        assertThat(notification.getValue().getRecipientId()).isEqualTo(assignee);
        assertThat(notification.getValue().getNotificationType())
            .isEqualTo("WORK_ITEM_ASSIGNED");
    }

    @Test
    void refusesDirectEditsToSyncedProjections() {
        WorkItem synced = new WorkItem();
        synced.setEventId(event.getId());
        synced.setContextType(EventCollaborationService.SERVICE_TASK);
        when(workItemPort.findByIdAndOrganizationId(any(), any()))
            .thenReturn(Optional.of(synced));

        assertThatThrownBy(() -> service.updateWorkItem(
            organizationId, event, UUID.randomUUID(), UUID.randomUUID(),
            null, null, null, null, "DONE", null, null, null, null, null
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("source record");
    }

    @Test
    void staleVersionEditRaisesAConflictInsteadOfLastWriteWins() {
        WorkItem item = adHocItem();
        // Someone else already bumped the version to 3.
        setVersion(item, 3);
        when(workItemPort.findByIdAndOrganizationId(any(), any()))
            .thenReturn(Optional.of(item));

        assertThatThrownBy(() -> service.updateWorkItem(
            organizationId, event, UUID.randomUUID(), UUID.randomUUID(),
            2L, "New title", null, null, null, null, null, null, null, null
        )).isInstanceOf(OptimisticLockingFailureException.class);
    }

    @Test
    void completingWorkSetsCompletionAndNotifiesTheReporter() {
        UUID reporter = UUID.randomUUID();
        UUID actor = UUID.randomUUID();
        WorkItem item = adHocItem();
        item.setReportedBy(reporter);
        when(workItemPort.findByIdAndOrganizationId(any(), any()))
            .thenReturn(Optional.of(item));

        WorkItem updated = service.updateWorkItem(
            organizationId, event, actor, UUID.randomUUID(),
            null, null, null, null, "done", null, null, null, null, null
        );

        assertThat(updated.getStatus()).isEqualTo("DONE");
        assertThat(updated.getCompletedAt()).isNotNull();

        ArgumentCaptor<UserNotification> notification =
            ArgumentCaptor.forClass(UserNotification.class);
        verify(notificationPort).saveNotification(notification.capture());
        assertThat(notification.getValue().getRecipientId()).isEqualTo(reporter);
        assertThat(notification.getValue().getNotificationType())
            .isEqualTo("WORK_ITEM_COMPLETED");
    }

    @Test
    void myWorkIncludesUnassignedAdHocItemsTheUserReported() {
        UUID userId = UUID.randomUUID();
        WorkItem assigned = adHocItem();
        assigned.setId(UUID.randomUUID());
        assigned.setCreatedAt(Instant.now());
        assigned.setAssignedTo(userId);
        WorkItem reportedUnassigned = adHocItem();
        reportedUnassigned.setId(UUID.randomUUID());
        reportedUnassigned.setCreatedAt(Instant.now().minusSeconds(60));
        reportedUnassigned.setReportedBy(userId);

        when(workItemPort
            .findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId, event.getId(), userId))
            .thenReturn(List.of(assigned));
        // The reporter query also returns the assigned item: dedupe must hold.
        when(workItemPort.findByOrganizationIdAndEventIdAndContextTypeAndReportedBy(
            organizationId, event.getId(), EventCollaborationService.AD_HOC, userId))
            .thenReturn(List.of(reportedUnassigned, assigned));

        List<WorkItem> myWork =
            service.listMyWork(organizationId, event.getId(), userId);

        assertThat(myWork).containsExactly(assigned, reportedUnassigned);
    }

    private WorkItem adHocItem() {
        WorkItem item = new WorkItem();
        item.setEventId(event.getId());
        item.setOrganizationId(organizationId);
        item.setContextType(EventCollaborationService.AD_HOC);
        item.setContextId(UUID.randomUUID());
        item.setItemType("TASK");
        item.setTitle("Collect venue sign-off");
        item.setStage("CLOSEOUT");
        item.setStatus("OPEN");
        item.setPriority("MEDIUM");
        return item;
    }

    private void setVersion(WorkItem item, long version) {
        try {
            var field = WorkItem.class.getDeclaredField("version");
            field.setAccessible(true);
            field.set(item, version);
        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
