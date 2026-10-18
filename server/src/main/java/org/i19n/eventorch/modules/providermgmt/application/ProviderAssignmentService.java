package org.i19n.eventorch.modules.providermgmt.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderAssignmentPort;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.application.exception.ProviderNotFoundException;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProviderAssignmentService {

    private final ApplicationTime applicationTime;

    private final ProviderAssignmentPort assignmentPort;
    private final ProviderCatalogPort providerCatalogPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;

    @Transactional
    public ProviderAssignment assign(
        UUID serviceRequirementId,
        UUID providerId,
        UUID offeringId,
        String agreedScope,
        BigDecimal agreedCost,
        LocalDate startDate,
        LocalDate endDate,
        UUID invitationId
    ) {
        ServiceContext context = requireContext(serviceRequirementId);
        providerCatalogPort.findProviderByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));

        ProviderAssignment assignment = new ProviderAssignment();
        assignment.setServiceRequirementId(serviceRequirementId);
        assignment.setProviderId(providerId);
        assignment.setOfferingId(offeringId);
        assignment.setAgreedScope(agreedScope);
        assignment.setAgreedCost(agreedCost);
        assignment.setStartDate(startDate);
        assignment.setEndDate(endDate);
        assignment.setInvitationId(invitationId);
        assignment.setAssignedBy(tenantContext.getUserId());
        assignment.setAssignedAt(applicationTime.now());
        assignment.setStatus("PROPOSED");
        ProviderAssignment saved = assignmentPort.saveAssignment(assignment);
        collaborationService.trackActivity(
            context.event().getOrganizationId(),
            context.event().getId(),
            "PROVIDER_ASSIGNMENT_CREATED",
            EventCollaborationService.PROVIDER_ASSIGNMENT,
            saved.getId(),
            tenantContext.getUserId(),
            "Vendor assignment created for " + context.service().getServiceName(),
            null
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public List<ProviderAssignment> listByServiceRequirement(UUID serviceRequirementId) {
        return assignmentPort.findByServiceRequirementIdOrderByAssignedAtDesc(serviceRequirementId);
    }

    @Transactional(readOnly = true)
    public List<ProviderAssignment> listByProvider(UUID providerId) {
        return assignmentPort.findByProviderIdOrderByAssignedAtDesc(providerId);
    }

    @Transactional(readOnly = true)
    public ProviderAssignment getAssignment(UUID assignmentId) {
        return assignmentPort.findAssignmentById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));
    }

    @Transactional
    public ProviderAssignment updateStatus(UUID assignmentId, String status) {
        ProviderAssignment assignment = getAssignment(assignmentId);
        ServiceContext context = requireContext(assignment.getServiceRequirementId());
        assignment.setStatus(status);
        ProviderAssignment saved = assignmentPort.saveAssignment(assignment);
        collaborationService.trackActivity(
            context.event().getOrganizationId(),
            context.event().getId(),
            "PROVIDER_ASSIGNMENT_STATUS_UPDATED",
            EventCollaborationService.PROVIDER_ASSIGNMENT,
            saved.getId(),
            tenantContext.getUserId(),
            "Vendor assignment is now " + saved.getStatus().toLowerCase(),
            null
        );
        return saved;
    }

    @Transactional
    public ProviderAssignment updateAssignment(UUID assignmentId,
                                                String agreedScope, BigDecimal agreedCost,
                                                LocalDate startDate, LocalDate endDate, String status) {
        ProviderAssignment assignment = getAssignment(assignmentId);
        ServiceContext context = requireContext(assignment.getServiceRequirementId());
        if (agreedScope != null) assignment.setAgreedScope(agreedScope);
        if (agreedCost != null) assignment.setAgreedCost(agreedCost);
        if (startDate != null) assignment.setStartDate(startDate);
        if (endDate != null) assignment.setEndDate(endDate);
        if (status != null) assignment.setStatus(status);
        ProviderAssignment saved = assignmentPort.saveAssignment(assignment);
        collaborationService.trackActivity(
            context.event().getOrganizationId(),
            context.event().getId(),
            "PROVIDER_ASSIGNMENT_UPDATED",
            EventCollaborationService.PROVIDER_ASSIGNMENT,
            saved.getId(),
            tenantContext.getUserId(),
            "Vendor assignment updated for " + context.service().getServiceName(),
            null
        );
        return saved;
    }

    private ServiceContext requireContext(UUID serviceRequirementId) {
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(serviceRequirementId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Service requirement not found: " + serviceRequirementId
            ));
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(service.getPlanId())
            .orElseThrow(() -> new IllegalArgumentException("Event plan not found."));
        Event event = eventPort.findEventById(plan.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
        if (!tenantContext.getOrganizationId().equals(event.getOrganizationId())) {
            throw new IllegalArgumentException("Event does not belong to this organization.");
        }
        return new ServiceContext(event, service);
    }

    private record ServiceContext(Event event, ServiceRequirement service) {}
}
