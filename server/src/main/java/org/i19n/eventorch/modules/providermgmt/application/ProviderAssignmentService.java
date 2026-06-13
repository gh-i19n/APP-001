package org.i19n.eventorch.modules.providermgmt.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.providermgmt.application.exception.ProviderNotFoundException;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.i19n.eventorch.modules.providermgmt.infrastructure.repository.ProviderAssignmentRepository;
import org.i19n.eventorch.modules.providermgmt.infrastructure.repository.ProviderRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProviderAssignmentService {

    private final ProviderAssignmentRepository assignmentRepository;
    private final ProviderRepository providerRepository;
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
        providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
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
        assignment.setAssignedAt(Instant.now());
        assignment.setStatus("PROPOSED");
        return assignmentRepository.save(assignment);
    }

    @Transactional(readOnly = true)
    public List<ProviderAssignment> listByServiceRequirement(UUID serviceRequirementId) {
        return assignmentRepository.findByServiceRequirementIdOrderByAssignedAtDesc(serviceRequirementId);
    }

    @Transactional(readOnly = true)
    public List<ProviderAssignment> listByProvider(UUID providerId) {
        return assignmentRepository.findByProviderIdOrderByAssignedAtDesc(providerId);
    }

    @Transactional(readOnly = true)
    public ProviderAssignment getAssignment(UUID assignmentId) {
        return assignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));
    }

    @Transactional
    public ProviderAssignment updateStatus(UUID assignmentId, String status) {
        ProviderAssignment assignment = getAssignment(assignmentId);
        assignment.setStatus(status);
        return assignmentRepository.save(assignment);
    }

    @Transactional
    public ProviderAssignment updateAssignment(UUID assignmentId,
                                                String agreedScope, BigDecimal agreedCost,
                                                LocalDate startDate, LocalDate endDate, String status) {
        ProviderAssignment assignment = getAssignment(assignmentId);
        if (agreedScope != null) assignment.setAgreedScope(agreedScope);
        if (agreedCost != null) assignment.setAgreedCost(agreedCost);
        if (startDate != null) assignment.setStartDate(startDate);
        if (endDate != null) assignment.setEndDate(endDate);
        if (status != null) assignment.setStatus(status);
        return assignmentRepository.save(assignment);
    }
}
