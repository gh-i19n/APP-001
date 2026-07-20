package org.i19n.eventorch.modules.event.application.collaboration;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventCollaborationServiceTest {

    @Mock
    private ConversationPort conversationPort;
    @Mock
    private WorkItemPort workItemPort;
    @Mock
    private WorkCommentPort commentPort;
    @Mock
    private ActivityEntryPort activityPort;
    @Mock
    private UserNotificationPort notificationPort;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private EventCollaborationService service;

    @Test
    void synchronizesAPlanningIssueIntoAssignedWorkAndActivity() {
        UUID organizationId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID issueId = UUID.randomUUID();
        UUID assigneeId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        UUID conversationId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);

        PlanningIssue issue = new PlanningIssue();
        issue.setId(issueId);
        issue.setEventId(eventId);
        issue.setQuestion("What is the final guest count?");
        issue.setReason("Capacity depends on this answer.");
        issue.setAssignedTo(assigneeId);
        issue.setAssignedBy(actorId);
        issue.setSeverity(PlanningIssue.PlanningIssueSeverity.HIGH);
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);

        when(conversationPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId,
            EventCollaborationService.PLANNING_ISSUE,
            issueId
        )).thenReturn(Optional.empty());
        when(conversationPort.saveConversation(any())).thenAnswer(invocation -> {
            Conversation conversation = invocation.getArgument(0);
            conversation.setId(conversationId);
            return conversation;
        });
        when(workItemPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId,
            EventCollaborationService.PLANNING_ISSUE,
            issueId
        )).thenReturn(Optional.empty());

        service.synchronizePlanningIssue(
            issue,
            event,
            actorId,
            "CLARIFICATION_ASSIGNED",
            "Clarification assigned"
        );

        ArgumentCaptor<WorkItem> workItemCaptor = ArgumentCaptor.forClass(WorkItem.class);
        verify(workItemPort).saveWorkItem(workItemCaptor.capture());
        WorkItem workItem = workItemCaptor.getValue();
        assertThat(workItem.getAssignedTo()).isEqualTo(assigneeId);
        assertThat(workItem.getConversationId()).isEqualTo(conversationId);
        assertThat(workItem.getContextId()).isEqualTo(issueId);
        assertThat(workItem.getStatus()).isEqualTo("OPEN");
        verify(activityPort).saveActivity(any());
    }

    @Test
    void aLongContradictionQuestionIsTruncatedForTheWorkItemTitleNotDropped() {
        // A conflict over a long free-text field (e.g. description) embeds
        // the full value twice in the generated question — comfortably over
        // WorkItem.title's 500-char column limit. Regression guard for the
        // "value too long for type character varying(500)" failure that
        // rolled back the whole resolveIssue transaction.
        UUID organizationId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID issueId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);

        String longValue = "Introduce a fictional new enterprise AI platform and partner "
            + "ecosystem for CIOs, AI leaders, developers, customers, and media, translating "
            + "complex technology into credible business outcomes, generating demand and "
            + "equipping partners and technical audiences with clear adoption pathways.";
        String longQuestion = "The uploaded brief says description is \"" + longValue
            + "\", but the current Understanding of the Brief currently says \"To " + longValue
            + "\". Which value should the plan use?";
        assertThat(longQuestion.length()).isGreaterThan(500);

        PlanningIssue issue = new PlanningIssue();
        issue.setId(issueId);
        issue.setEventId(eventId);
        issue.setQuestion(longQuestion);
        issue.setReason("Detected during brief analysis.");
        issue.setSeverity(PlanningIssue.PlanningIssueSeverity.MEDIUM);
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);

        when(conversationPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId, EventCollaborationService.PLANNING_ISSUE, issueId
        )).thenReturn(Optional.empty());
        when(conversationPort.saveConversation(any())).thenAnswer(invocation -> {
            Conversation conversation = invocation.getArgument(0);
            conversation.setId(UUID.randomUUID());
            return conversation;
        });
        when(workItemPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId, EventCollaborationService.PLANNING_ISSUE, issueId
        )).thenReturn(Optional.empty());

        service.synchronizePlanningIssue(
            issue, event, actorId, "CLARIFICATION_RESOLVED", "Clarification resolved");

        ArgumentCaptor<WorkItem> workItemCaptor = ArgumentCaptor.forClass(WorkItem.class);
        verify(workItemPort).saveWorkItem(workItemCaptor.capture());
        String title = workItemCaptor.getValue().getTitle();
        assertThat(title).hasSizeLessThanOrEqualTo(500);
        assertThat(title).endsWith("…");
        assertThat(longQuestion).startsWith(title.substring(0, title.length() - 1));
    }

    @Test
    void aShortQuestionIsStoredAsTheWorkItemTitleUnchanged() {
        UUID organizationId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID issueId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);

        PlanningIssue issue = new PlanningIssue();
        issue.setId(issueId);
        issue.setEventId(eventId);
        issue.setQuestion("What is the final guest count?");
        issue.setReason("Capacity depends on this answer.");
        issue.setSeverity(PlanningIssue.PlanningIssueSeverity.MEDIUM);
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);

        when(conversationPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId, EventCollaborationService.PLANNING_ISSUE, issueId
        )).thenReturn(Optional.empty());
        when(conversationPort.saveConversation(any())).thenAnswer(invocation -> {
            Conversation conversation = invocation.getArgument(0);
            conversation.setId(UUID.randomUUID());
            return conversation;
        });
        when(workItemPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId, EventCollaborationService.PLANNING_ISSUE, issueId
        )).thenReturn(Optional.empty());

        service.synchronizePlanningIssue(
            issue, event, actorId, "CLARIFICATION_ASSIGNED", "Clarification assigned");

        ArgumentCaptor<WorkItem> workItemCaptor = ArgumentCaptor.forClass(WorkItem.class);
        verify(workItemPort).saveWorkItem(workItemCaptor.capture());
        assertThat(workItemCaptor.getValue().getTitle())
            .isEqualTo("What is the final guest count?");
    }

    @Test
    void addsTrimmedCommentToTheContextConversation() {
        UUID organizationId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID contextId = UUID.randomUUID();
        UUID conversationId = UUID.randomUUID();
        UUID authorId = UUID.randomUUID();

        Conversation conversation = new Conversation();
        conversation.setId(conversationId);
        conversation.setOrganizationId(organizationId);
        conversation.setEventId(eventId);
        conversation.setContextType(EventCollaborationService.PLANNING_ISSUE);
        conversation.setContextId(contextId);

        when(conversationPort.findByOrganizationIdAndContextTypeAndContextId(
            organizationId,
            EventCollaborationService.PLANNING_ISSUE,
            contextId
        )).thenReturn(Optional.of(conversation));
        when(commentPort.saveComment(any())).thenAnswer(invocation -> invocation.getArgument(0));

        WorkComment comment = service.addComment(
            organizationId,
            eventId,
            EventCollaborationService.PLANNING_ISSUE,
            contextId,
            authorId,
            "  Please confirm the revised count.  "
        );

        assertThat(comment.getBody()).isEqualTo("Please confirm the revised count.");
        assertThat(comment.getConversationId()).isEqualTo(conversationId);
        assertThat(comment.getAuthorId()).isEqualTo(authorId);
        verify(activityPort).saveActivity(any());
    }
}
