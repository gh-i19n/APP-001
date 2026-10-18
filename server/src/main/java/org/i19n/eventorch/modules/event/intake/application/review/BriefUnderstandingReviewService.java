package org.i19n.eventorch.modules.event.intake.application.review;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.RealtimeSignal;
import org.springframework.context.ApplicationEventPublisher;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingReviewStatusResponse;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.planning.application.review.ReviewEmailDeliveryException;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BigIdeaReviewTokenRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BriefUnderstandingReviewService {

    private static final String REVIEW_TYPE = "BRIEF_UNDERSTANDING";

    private final BigIdeaReviewTokenRepository tokenRepository;
    private final BriefUnderstandingService understandingService;
    private final BriefUnderstandingReviewEmailService emailService;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final EventClientContactRepository clientContactRepository;
    private final UserRepository userRepository;
    private final PlanningIssueRepository issueRepository;
    private final PlanningIssueResolutionService issueResolutionService;
    private final ExternalPortalAccessService externalPortalAccessService;
    private final ApplicationEventPublisher eventPublisher;
    private final EventCollaborationService collaborationService;
    private final ApplicationTime applicationTime;

    @Value("${eventorch.client-portal-url:http://localhost:3004}")
    private String clientPortalUrl;

    public record ReviewData(
        String eventName,
        CorporateEventNormalization understanding,
        String tokenStatus,
        String clientComment,
        boolean expired,
        List<PlanningIssueResponse> clarificationQuestions
    ) {}

    public record ReviewSendResult(
        List<BigIdeaReviewToken> sentTokens,
        List<String> failedRecipients
    ) {}

    @Transactional
    public ReviewSendResult createAndSend(
        UUID planId,
        UUID organizationId,
        UUID createdBy,
        List<String> clientEmails
    ) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        Event event = eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        if (!understandingService.exists(planId)) {
            throw new IllegalStateException(
                "Upload a brief to create an Understanding of the Brief before sending it for review."
            );
        }
        if (!understandingService.allChaptersConfirmed(planId)) {
            throw new IllegalStateException(
                "Confirm every chapter of the Brief Understanding before sending it to the client."
            );
        }
        List<EventClientContact> recipients = resolveRecipients(event.getId(), clientEmails);
        String snapshotJson = understandingService.getDraftJson(planId);
        String eventName = plan.getEventName() != null && !plan.getEventName().isBlank()
            ? plan.getEventName()
            : event.getName();
        User planner = userRepository.findById(createdBy).orElse(null);
        String plannerName = planner == null
            ? "Your event planner"
            : (planner.getFirstName() + " " + planner.getLastName()).trim();

        emailService.validateConfiguration();
        UUID batchId = UUID.randomUUID();
        List<BigIdeaReviewToken> tokens = recipients.stream().map(recipient -> {
            BigIdeaReviewToken token = new BigIdeaReviewToken();
            token.setPlanId(planId);
            token.setBatchId(batchId);
            token.setReviewType(REVIEW_TYPE);
            token.setSnapshotJson(snapshotJson);
            token.setToken(UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "").substring(0, 16));
            token.setClientName(recipient.getName());
            token.setClientEmail(recipient.getEmail());
            token.setExpiresAt(applicationTime.now().plus(30, ChronoUnit.DAYS));
            token.setCreatedAt(applicationTime.now());
            token.setCreatedBy(createdBy);
            return token;
        }).toList();
        tokenRepository.saveAllAndFlush(tokens);
        List<BigIdeaReviewToken> sentTokens = new ArrayList<>();
        List<String> failedRecipients = new ArrayList<>();
        for (int index = 0; index < tokens.size(); index++) {
            BigIdeaReviewToken token = tokens.get(index);
            EventClientContact recipient = recipients.get(index);
            String portalUrl = portalUrlFor(event.getId(), recipient.getId());
            try {
                emailService.sendReviewEmail(
                    token.getClientEmail(),
                    token.getClientName(),
                    plannerName,
                    eventName,
                    portalUrl
                );
                sentTokens.add(token);
            } catch (ReviewEmailDeliveryException exception) {
                failedRecipients.add(token.getClientEmail());
                tokenRepository.delete(token);
            }
        }
        if (sentTokens.isEmpty()) {
            throw new IllegalStateException(
                "The review email could not be delivered. Please try again."
            );
        }
        understandingService.markUnderReview(planId);
        return new ReviewSendResult(sentTokens, failedRecipients);
    }

    @Transactional(readOnly = true)
    public ReviewData getReviewData(String tokenValue) {
        BigIdeaReviewToken token = requireToken(tokenValue);
        CorporateEventPlan plan = planRepository.findById(token.getPlanId())
            .orElseThrow(() -> new NoSuchElementException("Plan not found."));
        String eventName = plan.getEventName() != null && !plan.getEventName().isBlank()
            ? plan.getEventName()
            : eventRepository.findById(plan.getEventId())
                .map(Event::getName)
                .orElse("Your event");
        return new ReviewData(
            eventName,
            understandingService.deserializeSnapshot(token.getSnapshotJson()),
            token.getStatus(),
            token.getClientComment(),
            token.isExpired(applicationTime.now()),
            clarificationQuestions(plan.getEventId())
        );
    }

    @Transactional
    public void submitDecision(
        String tokenValue,
        String decision,
        String comment,
        Map<UUID, Map<String, Object>> answers
    ) {
        BigIdeaReviewToken token = requireToken(tokenValue);
        if (token.isExpired(applicationTime.now())) {
            throw new IllegalStateException("This review link has expired.");
        }
        if (!token.isPending()) {
            throw new IllegalStateException("A decision has already been submitted for this review.");
        }
        if (!"APPROVED".equals(decision) && !"CHANGES_REQUESTED".equals(decision)) {
            throw new IllegalArgumentException("Decision must be APPROVED or CHANGES_REQUESTED.");
        }
        if ("CHANGES_REQUESTED".equals(decision) && (comment == null || comment.isBlank())) {
            throw new IllegalArgumentException("A comment is required when requesting changes.");
        }

        CorporateEventPlan plan = planRepository.findById(token.getPlanId())
            .orElseThrow(() -> new NoSuchElementException("Plan not found."));
        if (answers != null) {
            answers.forEach((issueId, answer) ->
                issueResolutionService.resolveIssue(
                    plan.getEventId(),
                    issueId,
                    answer,
                    "client:" + token.getClientEmail()
                )
            );
        }
        if ("APPROVED".equals(decision)
            && hasUnresolvedClarificationQuestions(plan.getEventId())) {
            throw new IllegalStateException(
                "Answer all clarification questions before confirming the understanding."
            );
        }

        token.setStatus(decision);
        token.setClientComment(comment == null ? null : comment.trim());
        token.setReviewedAt(applicationTime.now());
        tokenRepository.saveAndFlush(token);
        // Push the client's decision to every planner watching the event.
        eventPublisher.publishEvent(RealtimeSignal.review(plan.getEventId()));
        eventRepository.findById(plan.getEventId()).ifPresent(event -> {
            UUID plannerId = event.getLeadPlannerId() != null
                ? event.getLeadPlannerId()
                : event.getCreatedBy();
            collaborationService.notifyUser(
                event,
                plannerId,
                null,
                "BRIEF_UNDERSTANDING_REVIEWED",
                "APPROVED".equals(decision)
                    ? "Brief understanding confirmed"
                    : "Changes requested on brief understanding",
                token.getClientComment() != null
                    ? token.getClientComment()
                    : "The client reviewed the understanding of the brief.",
                "BRIEF_UNDERSTANDING_REVIEW",
                token.getId()
            );
        });

        if ("CHANGES_REQUESTED".equals(decision)) {
            understandingService.markChangesRequested(token.getPlanId());
            return;
        }

        List<BigIdeaReviewToken> batch = tokenRepository
            .findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
                token.getPlanId(), token.getBatchId(), REVIEW_TYPE);
        boolean allApproved = !batch.isEmpty()
            && batch.stream().allMatch(item -> "APPROVED".equals(item.getStatus()));
        if (allApproved) {
            understandingService.confirmReviewedSnapshot(
                token.getPlanId(),
                token.getSnapshotJson(),
                token.getCreatedBy()
            );
        }
    }

    @Transactional(readOnly = true)
    public List<BigIdeaReviewToken> getLatestBatch(UUID planId, UUID organizationId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        return tokenRepository
            .findTopByPlanIdAndReviewTypeOrderByCreatedAtDesc(planId, REVIEW_TYPE)
            .map(token -> tokenRepository
                .findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
                    planId, token.getBatchId(), REVIEW_TYPE))
            .orElseGet(List::of);
    }

    @Transactional(readOnly = true)
    public BriefUnderstandingReviewStatusResponse getReviewStatus(UUID planId, UUID organizationId) {
        List<BigIdeaReviewToken> tokens = getLatestBatch(planId, organizationId);
        if (tokens.isEmpty()) return null;
        List<BriefUnderstandingReviewStatusResponse.Recipient> recipients = tokens.stream()
            .map(t -> new BriefUnderstandingReviewStatusResponse.Recipient(
                t.getStatus(), t.getClientName(), t.getClientEmail(),
                t.getClientComment(), t.getExpiresAt().toString(), t.isExpired(applicationTime.now())))
            .toList();
        return new BriefUnderstandingReviewStatusResponse(tokens.getFirst().getBatchId(), recipients);
    }

    private BigIdeaReviewToken requireToken(String tokenValue) {
        BigIdeaReviewToken token = tokenRepository.findByToken(tokenValue)
            .orElseThrow(() -> new NoSuchElementException("Review link not found."));
        if (!REVIEW_TYPE.equals(token.getReviewType())) {
            throw new NoSuchElementException("Review link not found.");
        }
        return token;
    }

    private List<PlanningIssueResponse> clarificationQuestions(UUID eventId) {
        var eventToday = eventRepository.findById(eventId)
            .flatMap(applicationTime::todayForEventIfKnown)
            .orElse(null);
        return issueRepository.findByEventIdOrderByCreatedAtDesc(eventId)
            .stream()
            .filter(this::isClarificationQuestion)
            .map(issue -> PlanningIssueResponse.from(issue, eventToday))
            .toList();
    }

    private boolean hasUnresolvedClarificationQuestions(UUID eventId) {
        return issueRepository.findByEventIdOrderByCreatedAtDesc(eventId)
            .stream()
            .filter(this::isClarificationQuestion)
            .anyMatch(issue ->
                issue.getStatus() == PlanningIssue.PlanningIssueStatus.OPEN
                    || issue.getStatus() == PlanningIssue.PlanningIssueStatus.REOPENED
                    || issue.getStatus() == PlanningIssue.PlanningIssueStatus.ESCALATED
            );
    }

    private boolean isClarificationQuestion(PlanningIssue issue) {
        if (issue.getSource() == PlanningIssue.PlanningIssueSource.SYSTEM_RULE) {
            return true;
        }
        return issue.getSource() == PlanningIssue.PlanningIssueSource.AI_INFERRED
            && issue.getResolutionItemType() == ResolutionItemType.CONFLICTING_INFORMATION;
    }

    private List<EventClientContact> resolveRecipients(
        UUID eventId,
        List<String> requestedEmails
    ) {
        if (requestedEmails == null || requestedEmails.isEmpty()) {
            throw new IllegalArgumentException("Select at least one client contact.");
        }
        Set<String> requested = requestedEmails.stream()
            .filter(email -> email != null && !email.isBlank())
            .map(email -> email.trim().toLowerCase(Locale.ROOT))
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        Map<String, EventClientContact> contacts = new LinkedHashMap<>();
        clientContactRepository.findByEventIdOrderByCreatedAtAsc(eventId)
            .forEach(contact -> contacts.put(
                contact.getEmail().trim().toLowerCase(Locale.ROOT),
                contact
            ));
        List<EventClientContact> recipients = requested.stream()
            .map(contacts::get)
            .filter(java.util.Objects::nonNull)
            .toList();
        if (recipients.size() != requested.size()) {
            throw new IllegalArgumentException(
                "One or more selected recipients are not saved client contacts for this event."
            );
        }
        return recipients;
    }

    private String portalUrlFor(UUID eventId, UUID clientContactId) {
        return clientPortalUrl + "/client/"
            + externalPortalAccessService.ensureClientPortalAccess(eventId, clientContactId).getToken();
    }
}
