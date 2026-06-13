package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanAudienceService {

    private final CorporateEventPlanRepository planRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record AudienceDto(String audienceProfile, List<String> audienceSegments) {}

    public AudienceDto getAudience(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        return toDto(plan);
    }

    @Transactional
    public AudienceDto updateAudience(UUID planId, AudienceDto request) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        plan.setAudienceProfile(request.audienceProfile());
        plan.setAudienceSegmentsJson(serialize(request.audienceSegments()));
        planRepository.save(plan);
        return toDto(plan);
    }

    private AudienceDto toDto(CorporateEventPlan plan) {
        return new AudienceDto(plan.getAudienceProfile(), deserialize(plan.getAudienceSegmentsJson()));
    }

    private List<String> deserialize(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<List<String>>() {}); }
        catch (Exception e) { return List.of(); }
    }

    private String serialize(List<String> segments) {
        if (segments == null || segments.isEmpty()) return null;
        try { return objectMapper.writeValueAsString(segments); }
        catch (Exception e) { return null; }
    }
}
