package org.i19n.eventorch.modules.event.planning.application.collaboration;

import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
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

class EventCollaborationTaskTest {

    private final ConversationPort conversationPort = mock(ConversationPort.class);
    private final TaskPort taskPort = mock(TaskPort.class);
    private final WorkCommentPort commentPort = mock(WorkCommentPort.class);
    private final ActivityEntryPort activityPort = mock(ActivityEntryPort.class);
    private final UserNotificationPort notificationPort = mock(UserNotificationPort.class);

    private final org.springframework.context.ApplicationEventPublisher eventPublisher =
        mock(org.springframework.context.ApplicationEventPublisher.class);

    private final EventCollaborationService service = new EventCollaborationService(
        conversationPort, taskPort, commentPort, activityPort, notificationPort,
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
        when(taskPort.saveTask(any()))
            .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createsStageScopedAdHocWorkAndNotifiesTheAssignee() {
        UUID assignee = UUID.randomUUID();
        UUID actor = UUID.randomUUID();

        Task created = service.createTask(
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
            .isEqualTo("TASK_ASSIGNED");
    }

    @Test
    void refusesDirectEditsToSyncedProjections() {
        Task synced = new Task();
        synced.setEventId(event.getId());
        synced.setContextType(EventCollaborationService.SERVICE_TASK);
        when(taskPort.findByIdAndOrganizationId(any(), any()))
            .thenReturn(Optional.of(synced));

        assertThatThrownBy(() -> service.updateTask(
            organizationId, event, UUID.randomUUID(), UUID.randomUUID(),
            null, null, null, null, "DONE", null, null, null, null, null
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("source record");
    }

    @Test
    void staleVersionEditRaisesAConflictInsteadOfLastWriteWins() {
        Task item = adHocItem();
        // Someone else already bumped the version to 3.
        setVersion(item, 3);
        when(taskPort.findByIdAndOrganizationId(any(), any()))
            .thenReturn(Optional.of(item));

        assertThatThrownBy(() -> service.updateTask(
            organizationId, event, UUID.randomUUID(), UUID.randomUUID(),
            2L, "New title", null, null, null, null, null, null, null, null
        )).isInstanceOf(OptimisticLockingFailureException.class);
    }

    @Test
    void completingWorkSetsCompletionAndNotifiesTheReporter() {
        UUID reporter = UUID.randomUUID();
        UUID actor = UUID.randomUUID();
        Task item = adHocItem();
        item.setReportedBy(reporter);
        when(taskPort.findByIdAndOrganizationId(any(), any()))
            .thenReturn(Optional.of(item));

        Task updated = service.updateTask(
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
            .isEqualTo("TASK_COMPLETED");
    }

    @Test
    void myWorkIncludesUnassignedAdHocItemsTheUserReported() {
        UUID userId = UUID.randomUUID();
        Task assigned = adHocItem();
        assigned.setId(UUID.randomUUID());
        assigned.setCreatedAt(Instant.now());
        assigned.setAssignedTo(userId);
        Task reportedUnassigned = adHocItem();
        reportedUnassigned.setId(UUID.randomUUID());
        reportedUnassigned.setCreatedAt(Instant.now().minusSeconds(60));
        reportedUnassigned.setReportedBy(userId);

        when(taskPort
            .findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
                organizationId, event.getId(), userId))
            .thenReturn(List.of(assigned));
        // The reporter query also returns the assigned item: dedupe must hold.
        when(taskPort.findByOrganizationIdAndEventIdAndContextTypeAndReportedBy(
            organizationId, event.getId(), EventCollaborationService.AD_HOC, userId))
            .thenReturn(List.of(reportedUnassigned, assigned));

        List<Task> myWork =
            service.listMyWork(organizationId, event.getId(), userId);

        assertThat(myWork).containsExactly(assigned, reportedUnassigned);
    }

    private Task adHocItem() {
        Task item = new Task();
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

    private void setVersion(Task item, long version) {
        try {
            var field = Task.class.getDeclaredField("version");
            field.setAccessible(true);
            field.set(item, version);
        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
