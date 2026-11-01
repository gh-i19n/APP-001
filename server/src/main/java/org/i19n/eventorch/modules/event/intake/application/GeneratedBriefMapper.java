package org.i19n.eventorch.modules.event.intake.application;

import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftService.Snapshot;
import org.i19n.eventorch.modules.briefauthoring.domain.*;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.*;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline.BriefAnalysisResult;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;
import java.math.BigDecimal;
import java.util.*;

/** Maps accepted author assertions only. Proposals never become factual planning values. */
@Component
public class GeneratedBriefMapper {
    private final JsonMapper mapper = JsonMapper.builder().build();
    public Snapshot snapshot(String json) {
        Snapshot stored = mapper.readValue(json, Snapshot.class);
        return new Snapshot(stored.id(), stored.revision(), stored.intent(), stored.content().upgraded());
    }
    public String serialize(Snapshot snapshot) { return mapper.writeValueAsString(snapshot); }
    public BriefAnalysisResult map(String json) {
        Snapshot snapshot = snapshot(json);
        ObjectNode root = mapper.valueToTree(CorporateEventNormalization.empty());
        List<BriefExtractionResult.ExtractedField> evidence = new ArrayList<>();
        List<CorporateEventNormalization.AssumptionItem> assumptions = new ArrayList<>();
        List<String> dates = new ArrayList<>();
        for (BriefField key : BriefField.values()) {
            var field = snapshot.content().field(key).orElseThrow();
            if (!field.usable()) {
                if (field.value() != null) assumptions.add(new CorporateEventNormalization.AssumptionItem(key.label + ": " + field.value(), "Unadopted AI suggestion from the source brief; not an event fact."));
                continue;
            }
            String value = field.value();
            if (key.planningPath == null) {
                assumptions.add(new CorporateEventNormalization.AssumptionItem(key.label + ": " + value,
                    "Additional authored brief context (" + BriefContent.sourceLabel(field) + "); retained for planner review alongside the full source document."));
                continue;
            }
            if (key == BriefField.END_DATE && snapshot.content().supplied(BriefField.START_DATE) == null) {
                assumptions.add(new CorporateEventNormalization.AssumptionItem("End date supplied by author: " + value, "No start date has been decided. The end date has not been projected as an event start date."));
                continue;
            }
            if (field.origin() == BriefContent.Origin.AI_SUGGESTION) assumptions.add(new CorporateEventNormalization.AssumptionItem(
                key.label + ": " + value, "AI suggestion adopted by the brief author. Still requires the usual planner and client review."));
            Object typed = switch (key) {
                case ONSITE_COUNT, ONLINE_COUNT -> Integer.valueOf(value);
                case BUDGET -> new BigDecimal(value);
                case BRANDING, INCLUSIONS, EXCLUSIONS, DELIVERABLES -> value.lines().filter(s -> !s.isBlank()).toList();
                default -> value;
            };
            if (key == BriefField.START_DATE || key == BriefField.END_DATE) dates.add(value);
            else if (key == BriefField.STAKEHOLDERS) {
                root.set("stakeholders", mapper.valueToTree(List.of(new CorporateEventNormalization.StakeholderGroup(null, null, null, value, null))));
            } else if (key == BriefField.DEADLINES || key == BriefField.GOVERNANCE) {
                String current = root.path("complianceAndGovernance").path("governanceNotes").asString("");
                BriefFactCompiler.set(root, key.planningPath, mapper.valueToTree((current.isBlank() ? "" : current + "\n") + key.label + ": " + value));
            } else BriefFactCompiler.set(root, key.planningPath, mapper.valueToTree(typed));
            if (BriefFactCompiler.PATHS.containsValue(key.planningPath) || key == BriefField.START_DATE || key == BriefField.END_DATE)
                evidence.add(BriefExtractionResult.ExtractedField.explicitField(key.planningPath, value, null,
                    "Brief author: " + field.disposition() + " / " + field.origin(), value));
        }
        BriefFactCompiler.set(root, "eventIdentity.dates", mapper.valueToTree(dates));
        root.set("assumptions", mapper.valueToTree(assumptions));
        return new BriefAnalysisResult(CorporateEventClassification.empty(), mapper.treeToValue(root, CorporateEventNormalization.class), assumptions, List.of(), evidence);
    }
}
