package org.i19n.eventorch.modules.event.application.review;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.application.extraction.BriefAnalysisService;
import org.i19n.eventorch.modules.event.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssueEscalation;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueEscalationRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueEscalationPublicData;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueEscalationStatus;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueResponse;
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

    private final PlanningIssueRepository issueRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final CorporateEventPlanRepository planRepository;
    private final PlanningIssueEscalationRepository escalationRepository;
    private final PlanningIssueResolutionService resolutionService;
    private final BriefAnalysisService briefAnalysisService;
    private final PlanningIssueEscalationEmailService emailService;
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

        var event = eventService.findEventById(eventId);
        String plannerName = event.getLeadPlannerName();
        String eventName = event.getName();

        String token = UUID.randomUUID().toString().replace("-", "")
            + UUID.randomUUID().toString().replace("-", "");

        PlanningIssueEscalation escalation = new PlanningIssueEscalation();
        escalation.setIssueId(issueId);
        escalation.setToken(token);
        escalation.setClientEmail(clientEmail);
        escalation.setClientName(clientName);
        escalation.setStatus("PENDING");
        escalation.setExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        escalation.setCreatedBy(createdBy);
        escalationRepository.save(escalation);

        issue.setStatus(PlanningIssue.PlanningIssueStatus.ESCALATED);
        issueRepository.save(issue);

        emailService.sendEscalationEmail(
            clientEmail, clientName, plannerName, eventName,
            issue.getQuestion(), issue.getReason(), token
        );

        return new PlanningIssueEscalationStatus(
            escalation.getId(), token, clientEmail, clientName,
            "PENDING", escalation.getExpiresAt(), false
        );
    }

    @Transactional
    public PlanningIssueEscalationStatus escalateMissingField(
        UUID eventId,
        UUID planId,
        UUID fieldId,
        UUID createdBy,
        String clientEmail,
        String clientName,
        String answerSchemaJson
    ) {
        MissingField field = missingFieldRepository.findById(fieldId)
            .orElseThrow(() -> new IllegalArgumentException("Missing field not found: " + fieldId));
        if (!field.getPlanId().equals(planId)) {
            throw new IllegalArgumentException("Field does not belong to this plan.");
        }
        if (field.getStatus() == MissingField.MissingFieldStatus.RESOLVED) {
            throw new IllegalArgumentException("Field is already resolved.");
        }

        var event = eventService.findEventById(eventId);

        String token = UUID.randomUUID().toString().replace("-", "")
            + UUID.randomUUID().toString().replace("-", "");

        PlanningIssueEscalation escalation = new PlanningIssueEscalation();
        escalation.setMissingFieldId(fieldId);
        escalation.setPlanId(planId);
        escalation.setItemType("MISSING_FIELD");
        escalation.setEscalationSchemaJson(answerSchemaJson);
        escalation.setToken(token);
        escalation.setClientEmail(clientEmail);
        escalation.setClientName(clientName);
        escalation.setStatus("PENDING");
        escalation.setExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        escalation.setCreatedBy(createdBy);
        escalationRepository.save(escalation);

        field.setStatus(MissingField.MissingFieldStatus.ESCALATED);
        missingFieldRepository.save(field);

        emailService.sendEscalationEmail(
            clientEmail, clientName, event.getLeadPlannerName(), event.getName(),
            field.getQuestion(), null, token
        );

        return new PlanningIssueEscalationStatus(
            escalation.getId(), token, clientEmail, clientName,
            "PENDING", escalation.getExpiresAt(), false
        );
    }

    @Transactional(readOnly = true)
    public PlanningIssueEscalationPublicData getPublicData(String token) {
        PlanningIssueEscalation escalation = escalationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Escalation not found."));

        if ("MISSING_FIELD".equals(escalation.getItemType())) {
            MissingField field = missingFieldRepository.findById(escalation.getMissingFieldId())
                .orElseThrow(() -> new IllegalArgumentException("Field not found."));
            var plan = planRepository.findById(escalation.getPlanId())
                .orElseThrow(() -> new IllegalArgumentException("Plan not found."));
            var event = findEventByIdUnsafe(plan.getEventId());
            return new PlanningIssueEscalationPublicData(
                event.getName(),
                field.getQuestion(),
                null,
                escalation.getEscalationSchemaJson(),
                escalation.getStatus(),
                escalation.isExpired()
            );
        }

        PlanningIssue issue = issueRepository.findById(escalation.getIssueId())
            .orElseThrow(() -> new IllegalArgumentException("Issue not found."));

        var event = findEventByIdUnsafe(issue.getEventId());

        return new PlanningIssueEscalationPublicData(
            event.getName(),
            issue.getQuestion(),
            issue.getReason(),
            issue.getAnswerSchemaJson(),
            escalation.getStatus(),
            escalation.isExpired()
        );
    }

    @Transactional
    public PlanningIssueResponse submitAnswer(String token, Map<String, Object> answer) {
        PlanningIssueEscalation escalation = escalationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Escalation not found."));

        if (escalation.isExpired()) {
            throw new IllegalArgumentException("This escalation link has expired.");
        }
        if (!escalation.isPending()) {
            throw new IllegalArgumentException("This question has already been answered.");
        }

        escalation.setStatus("ANSWERED");
        escalation.setAnsweredAt(Instant.now());
        escalation.setAnswerJson(answer.toString());
        escalationRepository.save(escalation);

        String answerSummary = answer.values().stream().findFirst().map(Object::toString).orElse("");

        if ("MISSING_FIELD".equals(escalation.getItemType())) {
            MissingField field = missingFieldRepository.findById(escalation.getMissingFieldId())
                .orElseThrow(() -> new IllegalArgumentException("Field not found."));
            briefAnalysisService.updateField(escalation.getPlanId(), field.getFieldPath(), answerSummary);
            var plan = planRepository.findById(escalation.getPlanId()).orElse(null);
            if (plan != null) {
                notifyPlanner(escalation, findEventByIdUnsafe(plan.getEventId()), field.getQuestion(), answerSummary);
            }
            return null;
        }

        PlanningIssue issue = issueRepository.findById(escalation.getIssueId())
            .orElseThrow(() -> new IllegalArgumentException("Issue not found."));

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
    public PlanningIssueEscalationStatus getLatestEscalation(UUID issueId) {
        return escalationRepository.findTopByIssueIdOrderByCreatedAtDesc(issueId)
            .map(e -> new PlanningIssueEscalationStatus(
                e.getId(), e.getToken(), e.getClientEmail(), e.getClientName(),
                e.getStatus(), e.getExpiresAt(), e.isExpired()
            ))
            .orElse(null);
    }
}
