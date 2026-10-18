package org.i19n.eventorch.modules.event.planning.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueNotificationService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssueEscalation;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueEscalationRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.identity.application.NotificationPreferenceService;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueEscalationPublicData;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueEscalationStatus;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueEscalationService {

    private final ApplicationTime applicationTime;

    private final PlanningIssueRepository issueRepository;
    private final PlanningIssueEscalationRepository escalationRepository;
    private final PlanningIssueResolutionService resolutionService;
    private final PlanningIssueEscalationEmailService emailService;
    private final PlanningIssueNotificationService notificationService;
    private final NotificationPreferenceService preferenceService;
    private final EventService eventService;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;

    private Event findEventByIdUnsafe(java.util.UUID eventId) {
        return eventRepository.findById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
    }

    @Transactional
    public PlanningIssueEscalationStatus escalate(
        UUID eventId,
        UUID issueId,
        UUID createdBy,
        String clientEmail,
        String clientName
    ) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));

        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        if (issue.getStatus() == PlanningIssue.PlanningIssueStatus.RESOLVED
            || issue.getStatus() == PlanningIssue.PlanningIssueStatus.DISMISSED) {
            throw new IllegalArgumentException("Issue is already " + issue.getStatus() + " and cannot be escalated.");
        }
        if (issue.getStatus() == PlanningIssue.PlanningIssueStatus.ANSWERED) {
            throw new IllegalArgumentException("Review the submitted answer before asking the client again.");
        }

        var event = eventService.findEventById(eventId);
        String plannerName = event.getLeadPlannerName();
        String eventName = event.getName();

        String token = UUID.randomUUID().toString().replace("-", "")
            + UUID.randomUUID().toString().replace("-", "");

        escalationRepository.findTopByIssueIdOrderByCreatedAtDesc(issueId)
            .filter(PlanningIssueEscalation::isPending)
            .ifPresent(previous -> {
                previous.setExpiresAt(applicationTime.now());
                escalationRepository.save(previous);
            });

        PlanningIssueEscalation escalation = new PlanningIssueEscalation();
        escalation.setIssueId(issueId);
        escalation.setToken(token);
        escalation.setClientEmail(clientEmail);
        escalation.setClientName(clientName);
        escalation.setStatus("PENDING");
        Instant createdAt = applicationTime.now();
        escalation.setCreatedAt(createdAt);
        escalation.setExpiresAt(createdAt.plus(30, ChronoUnit.DAYS));
        escalation.setCreatedBy(createdBy);
        escalationRepository.save(escalation);

        issue.setStatus(PlanningIssue.PlanningIssueStatus.ESCALATED);
        PlanningIssue saved = issueRepository.save(issue);

        emailService.sendEscalationEmail(
            clientEmail, clientName, plannerName, eventName,
            issue.getQuestion(), issue.getReason(), token
        );

        if (saved.getAssignedTo() != null && !saved.getAssignedTo().equals(createdBy)) {
            var pref = preferenceService.getOrCreate(saved.getAssignedTo());
            if (pref.isNotifyOnEscalation()) {
                userRepository.findById(saved.getAssignedTo()).ifPresent(assignee ->
                    notificationService.notifyEscalated(saved, assignee, eventRepository.findById(eventId).orElseThrow())
                );
            }
        }

        return new PlanningIssueEscalationStatus(
            escalation.getId(), clientEmail, clientName,
            "PENDING", escalation.getExpiresAt(), false
        );
    }

    @Transactional(readOnly = true)
    public PlanningIssueEscalationPublicData getPublicData(String token) {
        PlanningIssueEscalation escalation = escalationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Escalation not found."));

        PlanningIssue issue = issueRepository.findById(escalation.getIssueId())
            .orElseThrow(() -> new IllegalArgumentException("Issue not found."));

        var event = findEventByIdUnsafe(issue.getEventId());

        return new PlanningIssueEscalationPublicData(
            event.getName(),
            issue.getQuestion(),
            issue.getReason(),
            issue.getAnswerSchemaJson(),
            escalation.getStatus(),
            escalation.isExpired(applicationTime.now()),
            issue.getStatus() != PlanningIssue.PlanningIssueStatus.ESCALATED
        );
    }

    @Transactional
    public PlanningIssueResponse submitAnswer(String token, Map<String, Object> answer) {
        PlanningIssueEscalation escalation = escalationRepository.findByTokenForUpdate(token)
            .orElseThrow(() -> new IllegalArgumentException("Escalation not found."));

        if (escalation.isExpired(applicationTime.now())) {
            throw new IllegalArgumentException("This escalation link has expired.");
        }
        if (!escalation.isPending()) {
            throw new IllegalArgumentException("This question has already been answered.");
        }

        PlanningIssue issue = issueRepository.findById(escalation.getIssueId())
            .orElseThrow(() -> new IllegalArgumentException("Issue not found."));
        if (issue.getStatus() != PlanningIssue.PlanningIssueStatus.ESCALATED) {
            throw new IllegalArgumentException("This question has already been settled by the planning team.");
        }

        escalation.setStatus("ANSWERED");
        escalation.setAnsweredAt(applicationTime.now());
        escalation.setAnswerJson(answer.toString());
        escalationRepository.save(escalation);

        String answerSummary = answer.values().stream().findFirst().map(Object::toString).orElse("");

        var result = resolutionService.resolveIssue(
            issue.getEventId(), issue.getId(), answer, "client:" + escalation.getClientEmail()
        );
        notifyPlanner(escalation, findEventByIdUnsafe(issue.getEventId()), issue.getQuestion(), answerSummary);
        return result.issue();
    }

    private void notifyPlanner(PlanningIssueEscalation escalation, Event event, String question, String answerSummary) {
        if (escalation.getCreatedBy() == null) return;
        userRepository.findById(escalation.getCreatedBy()).ifPresent(planner ->
            emailService.sendPlannerResponseNotification(
                planner.getEmail(),
                planner.getFirstName() != null ? planner.getFirstName() + " " + (planner.getLastName() != null ? planner.getLastName() : "") : planner.getEmail(),
                escalation.getClientName(),
                event.getName(),
                question,
                answerSummary
            )
        );
    }

    @Transactional(readOnly = true)
    public PlanningIssueEscalationStatus getLatestEscalation(UUID eventId, UUID issueId) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        return escalationRepository.findTopByIssueIdOrderByCreatedAtDesc(issueId)
            .map(e -> new PlanningIssueEscalationStatus(
                e.getId(), e.getClientEmail(), e.getClientName(),
                e.getStatus(), e.getExpiresAt(), e.isExpired(applicationTime.now())
            ))
            .orElse(null);
    }
}
