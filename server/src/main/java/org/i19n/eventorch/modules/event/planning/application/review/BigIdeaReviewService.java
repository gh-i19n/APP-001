package org.i19n.eventorch.modules.event.planning.application.review;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.RealtimeSignal;
import org.springframework.context.ApplicationEventPublisher;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BigIdeaReviewTokenRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaReviewStatusResponse;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class BigIdeaReviewService {

    private final ApplicationTime applicationTime;

    private static final String REVIEW_TYPE = "BIG_IDEA";

    private final BigIdeaReviewTokenRepository tokenRepository;
    private final BigIdeaGenerationService bigIdeaGenerationService;
    private final BigIdeaExportService bigIdeaExportService;
    private final BigIdeaReviewEmailService emailService;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final EventClientContactRepository clientContactRepository;
    private final UserRepository userRepository;
    private final ExternalPortalAccessService externalPortalAccessService;
    private final ApplicationEventPublisher eventPublisher;
    private final EventCollaborationService collaborationService;
    private final PlatformTransactionManager transactionManager;
    private final EntityManager entityManager;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Value("${eventorch.client-portal-url:http://localhost:3004}")
    private String clientPortalUrl;

    public record ReviewData(
        String eventName,
        BigIdea bigIdea,
        String tokenStatus,
        String clientComment,
        boolean expired,
        boolean superseded
    ) {}

    public record ReviewExport(byte[] content, String filename, String contentType) {}

    public record ReviewSendResult(UUID batchId, int sentCount, List<String> failedRecipients) {}

    public ReviewSendResult createAndSend(
        UUID planId,
        UUID organizationId,
        UUID createdBy,
        List<String> clientEmails
    ) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));

        Event event = eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + plan.getId()));
        String eventName = plan.getEventName() != null && !plan.getEventName().isBlank()
            ? plan.getEventName()
            : event.getName();
        List<EventClientContact> recipients = resolveRecipients(event.getId(), clientEmails);
        BigIdea bigIdea = bigIdeaGenerationService.getBigIdea(planId);
        if (bigIdea == null) {
            throw new IllegalStateException("No Big Idea found for plan: " + planId);
        }
        ensureReviewCanStart(planId, bigIdea);

        User planner = userRepository.findById(createdBy).orElse(null);
        String plannerName = planner != null
            ? planner.getFirstName() + " " + planner.getLastName()
            : "Your event planner";

        emailService.validateConfiguration();

        UUID batchId = UUID.randomUUID();
        List<BigIdeaReviewToken> reviewTokens = recipients.stream().map(recipient -> {
            String token = UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
            BigIdeaReviewToken reviewToken = new BigIdeaReviewToken();
            reviewToken.setPlanId(planId);
            reviewToken.setBatchId(batchId);
            reviewToken.setReviewType(REVIEW_TYPE);
            reviewToken.setSnapshotJson(serializeBigIdea(bigIdea));
            reviewToken.setToken(token);
            reviewToken.setClientName(recipient.getName());
            reviewToken.setClientEmail(recipient.getEmail());
            reviewToken.setExpiresAt(applicationTime.now().plus(30, ChronoUnit.DAYS));
            reviewToken.setCreatedAt(applicationTime.now());
            reviewToken.setCreatedBy(createdBy);
            return reviewToken;
        }).toList();
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            CorporateEventPlan lockedPlan = planRepository.lockById(planId)
                .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
            entityManager.refresh(lockedPlan);
            BigIdea current = bigIdeaGenerationService.getBigIdea(planId);
            if (!sameReviewedBigIdea(bigIdea, current)) {
                throw new IllegalStateException("The Big Idea changed. Review it before sharing again.");
            }
            ensureReviewCanStart(planId, current);
            tokenRepository.saveAll(reviewTokens);
            bigIdeaGenerationService.updateStatus(planId, "UNDER_REVIEW");
        });

        return sendBatch(event, eventName, plannerName, bigIdea, reviewTokens, recipients);
    }

    private void ensureReviewCanStart(UUID planId, BigIdea bigIdea) {
        Instant now = applicationTime.now();
        if (bigIdea == null) {
            throw new IllegalStateException("No Big Idea found for plan: " + planId);
        }
        if ("APPROVED".equals(bigIdea.status())) {
            throw new IllegalStateException("The Big Idea is already approved. Edit it before starting another review.");
        }
        if ("UNDER_REVIEW".equals(bigIdea.status()) && getLatestToken(planId)
            .map(token -> {
                List<BigIdeaReviewToken> batch = tokenRepository
                    .findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
                        planId, token.getBatchId(), REVIEW_TYPE);
                return batch.stream().anyMatch(BigIdeaReviewToken::isPending)
                    && batch.stream().filter(BigIdeaReviewToken::isPending)
                        .noneMatch(item -> item.isExpired(now));
            }).orElse(false)) {
            throw new IllegalStateException("A review is already active. Wait for responses or retry failed delivery.");
        }
    }

    public ReviewSendResult retryFailedDelivery(
        UUID planId, UUID organizationId, UUID createdBy, UUID batchId, List<String> clientEmails
    ) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        Event event = eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        BigIdeaReviewToken latest = getLatestToken(planId)
            .orElseThrow(() -> new IllegalStateException("No Big Idea review request to retry."));
        if (!latest.getBatchId().equals(batchId)) {
            throw new IllegalStateException("This review request has been replaced. Start a new review.");
        }
        List<EventClientContact> recipients = resolveRecipients(event.getId(), clientEmails);
        Map<String, BigIdeaReviewToken> tokensByEmail = new LinkedHashMap<>();
        tokenRepository.findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(planId, batchId, REVIEW_TYPE)
            .forEach(token -> tokensByEmail.put(normalizeEmail(token.getClientEmail()), token));
        List<BigIdeaReviewToken> failedTokens = recipients.stream().map(recipient -> {
            BigIdeaReviewToken token = tokensByEmail.get(normalizeEmail(recipient.getEmail()));
            if (token == null || "SENT".equals(token.getDeliveryStatus()) || !token.isPending()
                    || token.isExpired(applicationTime.now())) {
                throw new IllegalArgumentException("Only undelivered recipients in the current review can be retried.");
            }
            return token;
        }).toList();
        BigIdea bigIdea = bigIdeaGenerationService.getBigIdea(planId);
        if (bigIdea == null || !"UNDER_REVIEW".equals(bigIdea.status())
                || !sameReviewedBigIdea(deserializeBigIdea(latest.getSnapshotJson()), bigIdea)) {
            throw new IllegalStateException("The Big Idea changed. Send a new review request.");
        }
        User planner = userRepository.findById(createdBy).orElse(null);
        String plannerName = planner != null
            ? planner.getFirstName() + " " + planner.getLastName() : "Your event planner";
        String eventName = plan.getEventName() != null && !plan.getEventName().isBlank()
            ? plan.getEventName() : event.getName();
        emailService.validateConfiguration();
        return sendBatch(event, eventName, plannerName, bigIdea, failedTokens, recipients);
    }

    private ReviewSendResult sendBatch(
        Event event, String eventName, String plannerName, BigIdea bigIdea,
        List<BigIdeaReviewToken> tokens, List<EventClientContact> recipients
    ) {
        List<String> failedRecipients = new ArrayList<>();
        int sentCount = 0;
        for (int index = 0; index < tokens.size(); index++) {
            BigIdeaReviewToken token = tokens.get(index);
            EventClientContact recipient = recipients.get(index);
            try {
                emailService.sendReviewEmail(token.getClientEmail(), token.getClientName(), plannerName,
                    eventName, portalUrlFor(event.getId(), recipient.getId()), bigIdea);
                token.setDeliveryStatus("SENT");
                sentCount++;
            } catch (RuntimeException exception) {
                token.setDeliveryStatus("FAILED");
                failedRecipients.add(token.getClientEmail());
                log.warn("Big Idea review delivery failed for plan {} and recipient {}",
                    token.getPlanId(), token.getId(), exception);
            }
            tokenRepository.save(token);
        }
        return new ReviewSendResult(tokens.getFirst().getBatchId(), sentCount, failedRecipients);
    }

    public ReviewData getReviewData(String token) {
        BigIdeaReviewToken reviewToken = requireToken(token);

        CorporateEventPlan plan = planRepository.findById(reviewToken.getPlanId())
            .orElseThrow(() -> new NoSuchElementException("Plan not found."));

        String eventName = resolveEventName(plan);
        BigIdea bigIdea = reviewToken.getSnapshotJson() != null
            ? deserializeBigIdea(reviewToken.getSnapshotJson())
            : bigIdeaGenerationService.getBigIdea(reviewToken.getPlanId());

        BigIdea current = bigIdeaGenerationService.getBigIdea(reviewToken.getPlanId());
        boolean superseded = reviewToken.isPending() && (
            !getLatestToken(reviewToken.getPlanId()).map(latest ->
                latest.getBatchId().equals(reviewToken.getBatchId())).orElse(false)
            || !sameReviewedBigIdea(bigIdea, current)
            || current == null || !"UNDER_REVIEW".equals(current.status())
        );
        return new ReviewData(
            eventName, bigIdea,
            reviewToken.getStatus(), reviewToken.getClientComment(),
            reviewToken.isExpired(applicationTime.now()), superseded
        );
    }

    public ReviewExport exportReview(String token, String requestedFormat) {
        BigIdeaReviewToken reviewToken = requireToken(token);
        if (reviewToken.isExpired(applicationTime.now())) {
            throw new IllegalStateException("This review link has expired.");
        }

        String format = requestedFormat == null
            ? "pdf"
            : requestedFormat.trim().toLowerCase(Locale.ROOT);
        if (!"pdf".equals(format) && !"docx".equals(format)) {
            throw new IllegalArgumentException("Export format must be pdf or docx.");
        }

        return new ReviewExport(
            reviewToken.getSnapshotJson() != null
                ? bigIdeaExportService.exportSnapshot(
                    reviewToken.getPlanId(), reviewToken.getSnapshotJson(), format)
                : bigIdeaExportService.export(reviewToken.getPlanId(), format),
            bigIdeaExportService.getFilename(reviewToken.getPlanId(), format),
            "docx".equals(format)
                ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : "application/pdf"
        );
    }

    @Transactional
    public void submitDecision(String token, String decision, String comment) {
        BigIdeaReviewToken reviewToken = requireToken(token);
        planRepository.lockById(reviewToken.getPlanId())
            .orElseThrow(() -> new NoSuchElementException("Plan not found."));
        entityManager.refresh(reviewToken);
        BigIdeaReviewToken latest = getLatestToken(reviewToken.getPlanId())
            .orElseThrow(() -> new NoSuchElementException("Review request not found."));
        if (!latest.getBatchId().equals(reviewToken.getBatchId())) {
            throw new IllegalStateException("This review was replaced. Ask for the current request.");
        }

        if (reviewToken.isExpired(applicationTime.now())) {
            throw new IllegalStateException("This review link has expired.");
        }
        if (!reviewToken.isPending()) {
            throw new IllegalStateException("A decision has already been submitted for this review.");
        }
        BigIdea current = bigIdeaGenerationService.getBigIdea(reviewToken.getPlanId());
        if (current == null || !"UNDER_REVIEW".equals(current.status())) {
            throw new IllegalStateException("This review is no longer active. Ask for the current request.");
        }
        if (reviewToken.getSnapshotJson() != null) {
            BigIdea frozen = deserializeBigIdea(reviewToken.getSnapshotJson());
            if (!sameReviewedBigIdea(frozen, current)) {
                throw new IllegalStateException(
                    "The Big Idea changed after this review was sent. Send a fresh review request.");
            }
        }
        if (!"APPROVED".equals(decision) && !"CHANGES_REQUESTED".equals(decision)) {
            throw new IllegalArgumentException("Decision must be APPROVED or CHANGES_REQUESTED.");
        }
        if ("CHANGES_REQUESTED".equals(decision) && (comment == null || comment.isBlank())) {
            throw new IllegalArgumentException("A comment is required when requesting changes.");
        }

        reviewToken.setStatus(decision);
        reviewToken.setClientComment(comment == null ? null : comment.trim());
        reviewToken.setReviewedAt(applicationTime.now());
        tokenRepository.saveAndFlush(reviewToken);
        planRepository.findById(reviewToken.getPlanId())
            .ifPresent(plan -> {
                eventPublisher.publishEvent(RealtimeSignal.review(plan.getEventId()));
                eventRepository.findById(plan.getEventId()).ifPresent(event -> {
                    UUID plannerId = event.getLeadPlannerId() != null
                        ? event.getLeadPlannerId()
                        : event.getCreatedBy();
                    collaborationService.notifyUser(
                        event,
                        plannerId,
                        null,
                        "BIG_IDEA_REVIEWED",
                        "APPROVED".equals(decision)
                            ? "Big Idea approved"
                            : "Changes requested on Big Idea",
                        reviewToken.getClientComment() != null
                            ? reviewToken.getClientComment()
                            : "The client reviewed the Big Idea blueprint.",
                        "BIG_IDEA_REVIEW",
                        reviewToken.getId()
                    );
                });
            });

        if ("APPROVED".equals(decision)) {
            List<BigIdeaReviewToken> batch = tokenRepository
                .findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
                    reviewToken.getPlanId(), reviewToken.getBatchId(), REVIEW_TYPE);
            boolean allApproved = !batch.isEmpty() && batch.stream()
                .allMatch(item -> "APPROVED".equals(item.getStatus()));
            if (allApproved) {
                bigIdeaGenerationService.approveBigIdea(reviewToken.getPlanId(), reviewToken.getCreatedBy());
            }
        } else {
            bigIdeaGenerationService.updateStatus(reviewToken.getPlanId(), "CHANGES_REQUESTED");
        }
    }

    public Optional<BigIdeaReviewToken> getLatestToken(UUID planId) {
        return tokenRepository.findTopByPlanIdAndReviewTypeOrderByCreatedAtDesc(
            planId,
            REVIEW_TYPE
        );
    }

    public List<BigIdeaReviewToken> getLatestBatch(UUID planId, UUID organizationId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new NoSuchElementException("Plan not found: " + planId));
        resolveEventNameForOrganization(plan, organizationId);
        return getLatestToken(planId)
            .map(token -> tokenRepository
                .findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
                    planId, token.getBatchId(), REVIEW_TYPE))
            .orElseGet(List::of);
    }

    public BigIdeaReviewStatusResponse getReviewStatus(UUID planId, UUID organizationId) {
        List<BigIdeaReviewToken> tokens = getLatestBatch(planId, organizationId);
        if (tokens.isEmpty()) return null;
        List<BigIdeaReviewStatusResponse.Recipient> recipients = tokens.stream()
            .map(t -> new BigIdeaReviewStatusResponse.Recipient(
                t.getStatus(), t.getClientName(), t.getClientEmail(),
                t.getClientComment(), t.getExpiresAt().toString(), t.isExpired(applicationTime.now()),
                t.getDeliveryStatus()))
            .toList();
        return new BigIdeaReviewStatusResponse(tokens.getFirst().getBatchId(), recipients);
    }

    private BigIdeaReviewToken requireToken(String tokenValue) {
        BigIdeaReviewToken token = tokenRepository.findByToken(tokenValue)
            .orElseThrow(() -> new NoSuchElementException("Review link not found."));
        if (!REVIEW_TYPE.equals(token.getReviewType())) {
            throw new NoSuchElementException("Review link not found.");
        }
        return token;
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
            .map(BigIdeaReviewService::normalizeEmail)
            .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        if (requested.isEmpty()) {
            throw new IllegalArgumentException("Select at least one client contact.");
        }

        Map<String, EventClientContact> contactsByEmail = new LinkedHashMap<>();
        clientContactRepository.findByEventIdOrderByCreatedAtAsc(eventId)
            .forEach(contact -> {
                if (contact.getEmail() != null && !contact.getEmail().isBlank()) {
                    contactsByEmail.putIfAbsent(normalizeEmail(contact.getEmail()), contact);
                }
            });

        List<EventClientContact> recipients = requested.stream()
            .map(contactsByEmail::get)
            .filter(java.util.Objects::nonNull)
            .toList();
        if (recipients.size() != requested.size()) {
            throw new IllegalArgumentException(
                "One or more selected recipients are not saved client contacts for this event.");
        }
        return recipients;
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String serializeBigIdea(BigIdea bigIdea) {
        try {
            return objectMapper.writeValueAsString(bigIdea);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to freeze the Big Idea review package.", exception);
        }
    }

    private BigIdea deserializeBigIdea(String snapshotJson) {
        try {
            return objectMapper.readValue(snapshotJson, BigIdea.class);
        } catch (Exception exception) {
            throw new IllegalStateException("The frozen Big Idea review package is invalid.", exception);
        }
    }

    private boolean sameReviewedBigIdea(BigIdea frozen, BigIdea current) {
        if (frozen == null || current == null) {
            return frozen == current;
        }
        return reviewedPackage(frozen).equals(reviewedPackage(current));
    }

    private BigIdea reviewedPackage(BigIdea bigIdea) {
        return new BigIdea(
            null,
            bigIdea.version(),
            bigIdea.generatedAt(),
            bigIdea.lockedSections(),
            bigIdea.businessObjective(),
            bigIdea.businessContext(),
            bigIdea.strategicPriority(),
            bigIdea.primaryAudience(),
            bigIdea.currentAudienceState(),
            bigIdea.desiredAudienceState(),
            bigIdea.strategicTension(),
            bigIdea.audienceInsight(),
            bigIdea.singleMindedProposition(),
            bigIdea.bigIdea(),
            bigIdea.theme(),
            bigIdea.tagline(),
            bigIdea.keyMessage(),
            bigIdea.rationale(),
            bigIdea.organizationalRelevance(),
            bigIdea.distinctiveness(),
            bigIdea.audienceTransformation(),
            bigIdea.experiencePrinciples(),
            bigIdea.applicationGuide(),
            bigIdea.visualDirection(),
            bigIdea.aiMetadata()
        );
    }

    private void resolveEventNameForOrganization(CorporateEventPlan plan, UUID organizationId) {
        eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
                       .map(event -> {
                           if (plan.getEventName() != null && !plan.getEventName().isBlank()) {
                               return plan.getEventName();
                           }
                           return event.getName();
                       })
                       .orElseThrow(() -> new NoSuchElementException("Plan not found: " + plan.getId()));
    }

    private String resolveEventName(CorporateEventPlan plan) {
        if (plan.getEventName() != null && !plan.getEventName().isBlank()) {
            return plan.getEventName();
        }
        return eventRepository.findById(plan.getEventId())
            .map(Event::getName)
            .orElse("Your event");
    }

    private String portalUrlFor(UUID eventId, UUID clientContactId) {
        return clientPortalUrl + "/client/"
            + externalPortalAccessService.ensureClientPortalAccess(eventId, clientContactId).getToken();
    }
}
