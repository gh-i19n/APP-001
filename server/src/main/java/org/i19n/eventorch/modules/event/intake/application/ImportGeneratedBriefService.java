package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.briefauthoring.application.*;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftStore;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftExportPort;
import org.i19n.eventorch.modules.briefauthoring.domain.BriefField;
import org.i19n.eventorch.modules.event.intake.application.port.BriefAttemptStore;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefIngestionService.UploadedFile;
import org.i19n.eventorch.modules.event.planning.application.*;
import org.i19n.eventorch.modules.event.planning.application.command.CreateEventCommand;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import java.util.*;
import static org.i19n.eventorch.modules.briefauthoring.application.BriefDraftProblem.Code.*;

@Service
@RequiredArgsConstructor
public class ImportGeneratedBriefService {
    private final BriefDraftService drafts;
    private final BriefDraftStore draftStore;
    private final BriefDraftExportPort exports;
    private final EventService events;
    private final EventPermissions permissions;
    private final BriefAttemptService intake;
    private final BriefAttemptStore sources;
    private final OrganizationRepository organizations;
    private final TenantContext tenant;
    private final jakarta.persistence.EntityManager entityManager;
    private final JsonMapper mapper = JsonMapper.builder().build();

    @Transactional
    public BriefAttemptService.Status importDraft(String capability, UUID id, int revision, UUID key) {
        // Serialize conversions on the draft. An authorized replay survives guest-cookie expiry.
        draftStore.find(id, true);
        var existing = draftStore.conversion(id);
        if (existing.isPresent()) {
            var c = existing.get();
            authorize(c);
            if (c.revision() != revision) throw new BriefDraftProblem(CONFLICT, "A different revision of this brief already created an event. Open it, or make a new brief for another event.");
            return intake.latest(c.eventId().toString());
        }
        var organization = organizations.findById(tenant.getOrganizationId())
            .orElseThrow(() -> new BriefDraftProblem(FORBIDDEN, "A planner workspace is required to create an event."));
        if (!"PLANNER_ORG".equals(organization.getOrgType()))
            throw new BriefDraftProblem(FORBIDDEN, "Choose a planner workspace to create this event. You can still edit and download the brief.");
        var snapshot = drafts.handoff(capability, id, revision);
        // Hand off the same saved document the author can download. The ordinary intake
        // worker owns file reading, analysis, compilation and publication for every source.
        var document = exports.export(snapshot, "docx");
        String name = Optional.ofNullable(snapshot.content().supplied(BriefField.EVENT_NAME)).orElse("New event");
        var event = events.createEvent(new CreateEventCommand(name, null, EventType.CORPORATE_EVENT,
            null, null, null, null, null, null, null, null, null, null, null, null, true));
        entityManager.flush();
        if (!permissions.canEventAction(event.getId().toString(), "EDIT_CONCEPT")) throw new BriefDraftProblem(FORBIDDEN, "You cannot add a brief to this event.");
        var receipt = intake.submit(event.getId().toString(), key, "", new UploadedFile(
            "event-brief-r" + revision + "." + document.extension(), document.contentType(), document.bytes()));
        sources.attachAuthoringSnapshot(receipt.documentId(), mapper.writeValueAsString(snapshot), revision);
        draftStore.convert(new BriefDraftStore.Conversion(id, revision, tenant.getOrganizationId(), tenant.getUserId(), key,
            event.getId(), receipt.documentId(), receipt.id()));
        return receipt;
    }
    @Transactional(readOnly = true)
    public BriefAttemptService.Status resolve(UUID id) {
        var conversion = draftStore.conversion(id);
        if (conversion.isEmpty()) return null;
        authorize(conversion.get());
        return intake.latest(conversion.get().eventId().toString());
    }
    private void authorize(BriefDraftStore.Conversion c) {
        if (!c.actorId().equals(tenant.getUserId()) || !c.organizationId().equals(tenant.getOrganizationId())
            || !permissions.canEventAction(c.eventId().toString(), "VIEW_EVENT"))
            throw new BriefDraftProblem(FORBIDDEN, "This brief's event is not available in your current workspace.");
    }
}
