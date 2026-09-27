package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;
import java.util.*;

/** Deterministic replacement comparison; absence never silently deletes a planner's work. */
@Service
@RequiredArgsConstructor
public class BriefReplacementService {
    private final BriefAttemptStore store;
    private final BriefUnderstandingPort understandings;
    private final EventService events;
    private final EventCollaborationPort eventPort;
    private final EventProjectionService projection;
    private final ConceptBaselineService baseline;
    private final TenantContext tenant;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private static final Set<String> INTERNAL = Set.of("assumptions","clarificationQuestions","contradictions","overallConfidence");

    /** Critical changed values use the existing contradiction queue; omissions and other edits use change review. */
    public CorporateEventNormalization stage(UUID event,UUID doc,CorporateEventNormalization old,CorporateEventNormalization candidate, Set<String> conflictPaths) {
        store.supersedeChanges(event);
        if (old == null || !BriefFactCompiler.reviewable(old)) return candidate;
        ObjectNode before=mapper.valueToTree(old), next=mapper.valueToTree(candidate);
        for (var section : before.properties()) {
            if (INTERNAL.contains(section.getKey())) continue;
            if (section.getValue().isObject()) {
                for (var field : section.getValue().properties()) compare(event,doc,next,section.getKey()+"."+field.getKey(),field.getValue(),at(next,section.getKey()+"."+field.getKey()),conflictPaths);
            } else compare(event,doc,next,section.getKey(),section.getValue(),next.get(section.getKey()),conflictPaths);
        }
        return mapper.treeToValue(next,CorporateEventNormalization.class);
    }
    private void compare(UUID event,UUID doc,ObjectNode next,String path,JsonNode old,JsonNode proposed,Set<String> conflictPaths) {
        if(proposed==null || proposed.isMissingNode()) proposed=mapper.nullNode();
        if (empty(old) || Objects.equals(old,proposed)) return;
        boolean critical=BriefFactCompiler.PATHS.containsValue(path) || path.equals("eventIdentity.dates");
        boolean queued=conflictPaths.contains(path) || path.equals("eventIdentity.dates") && (conflictPaths.contains("startDate") || conflictPaths.contains("endDate"));
        if (!critical || empty(proposed) || !queued) store.saveChange(new BriefAttemptStore.Change(UUID.randomUUID(),event,doc,path,old.toString(),proposed==null?"null":proposed.toString(),"OPEN"));
        put(next,path,old); // Display and projection retain the accepted value while a choice is pending.
    }
    public record ChangeView(UUID id,String path,JsonNode current,JsonNode proposed) {}
    @Transactional(readOnly=true)
    public List<ChangeView> list(String eventRef) {
        var event=events.findEventByIdOrSlug(eventRef);
        return store.openChanges(event.getId()).stream().map(c->new ChangeView(c.id(),c.path(),mapper.readTree(c.previousJson()),mapper.readTree(c.proposedJson()))).toList();
    }
    @Transactional
    public void decide(String eventRef,UUID id,boolean useUpdated) {
        var event=events.findEventByIdOrSlug(eventRef);
        store.lockEvent(event.getId(),tenant.getOrganizationId());
        baseline.requireEditableEvent(event.getId());
        if(event.isGraphLocked()) throw new IllegalStateException("This event is locked.");
        var change=store.change(event.getId(),id).orElseThrow();
        if (!change.status().equals("OPEN")) return;
        var u=understandings.findByEventId(event.getId()).orElseThrow();
        ObjectNode root=(ObjectNode)mapper.readTree(u.getDraftJson());
        if (!change.documentId().equals(u.getCurrentDocumentId()) || useUpdated && !Objects.equals(at(root,change.path()),mapper.readTree(change.previousJson())))
            throw new IllegalStateException("This value changed after the comparison. Reload the current brief before deciding.");
        if (useUpdated) {
            put(root,change.path(),mapper.readTree(change.proposedJson()));
            var normalized=mapper.treeToValue(root,CorporateEventNormalization.class);
            if (!BriefFactCompiler.reviewable(normalized)) throw new IllegalStateException("Keep at least one usable event detail or upload a clearer brief.");
            u.setDraftJson(mapper.writeValueAsString(normalized));
            projection.synchronize(event,normalized);
            eventPort.saveEvent(event);
        }
        u.setConfirmedChaptersJson(null);
        u.setStatus(BriefUnderstandingStatus.DRAFT);
        understandings.saveUnderstanding(u);
        projection.recordReplacementDecision(event.getId(),change.path(),change.documentId());
        store.decideChange(id,useUpdated?"ACCEPTED":"RETAINED",tenant.getUserId());
    }
    private static boolean empty(JsonNode n) { return n==null || n.isNull() || n.isArray() && n.isEmpty() || n.isString() && n.asString().isBlank(); }
    private static JsonNode at(ObjectNode root,String path) { return root.at("/"+path.replace('.','/')); }
    private static void put(ObjectNode root,String path,JsonNode value) {
        if(path.contains(".")) BriefFactCompiler.set(root,path,value); else root.set(path,value);
    }
}
