package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskDecision;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record EventRiskResponse(
    UUID id,
    long version,
    String risk,
    String headline,
    Priority likelihood,
    Priority impact,
    String mitigation,
    RiskStatus status,
    String sourceKind,
    UUID sourceId,
    UUID affectedPackageId,
    UUID ownerUserId,
    String evidence,
    String triggerCondition,
    LocalDate reviewDueDate,
    String decisionReason,
    String confidence,
    Instant lastObservedAt,
    Instant createdAt,
    List<String> linkedServiceIds,
    List<DecisionEntry> decisions
) {
    private static final ObjectMapper MAPPER = JsonMapper.builder().build();

    public record DecisionEntry(UUID actorUserId, RiskStatus fromStatus,
                                RiskStatus toStatus, String reason, Instant createdAt) {}

    public static EventRiskResponse from(RiskItem item, List<RiskDecision> history) {
        return new EventRiskResponse(
            item.getId(), item.getVersion(), item.getRisk(), item.getHeadline(), item.getLikelihood(),
            item.getImpact(), item.getMitigation(), item.getStatus(), item.getSourceKind(),
            item.getSourceId(), item.getAffectedPackageId(), item.getOwnerUserId(),
            item.getEvidence(), item.getTriggerCondition(), item.getReviewDueDate(),
            item.getDecisionReason(), item.getConfidence(), item.getLastObservedAt(),
            item.getCreatedAt(), linkedServices(item.getLinkedServiceIdsJson()),
            history.stream().map(entry -> new DecisionEntry(entry.getActorUserId(),
                entry.getFromStatus(), entry.getToStatus(), entry.getReason(),
                entry.getCreatedAt())).toList());
    }

    private static List<String> linkedServices(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            var node = MAPPER.readTree(json);
            if (!node.isArray()) return List.of();
            return java.util.stream.StreamSupport.stream(node.spliterator(), false)
                .map(value -> value.asString())
                .filter(value -> value != null && !value.isBlank())
                .toList();
        } catch (Exception ignored) {
            return List.of();
        }
    }
}
