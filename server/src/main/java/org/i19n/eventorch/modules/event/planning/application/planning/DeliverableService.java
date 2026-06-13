package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.Deliverable;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.DeliverableRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DeliverableService {

    private final DeliverableRepository deliverableRepository;
    private final TenantContext tenantContext;

    @Transactional
    public Deliverable create(UUID serviceRequirementId, String description,
                               LocalDate dueDate, String assignedTo, String acceptanceCriteria) {
        Deliverable d = new Deliverable();
        d.setServiceRequirementId(serviceRequirementId);
        d.setDescription(description);
        d.setDueDate(dueDate);
        d.setAssignedTo(assignedTo);
        d.setAcceptanceCriteria(acceptanceCriteria);
        d.setSortOrder(deliverableRepository.findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(serviceRequirementId).size());
        d.setCreatedBy(tenantContext.getUserId());
        return deliverableRepository.save(d);
    }

    @Transactional(readOnly = true)
    public List<Deliverable> listByServiceRequirement(UUID serviceRequirementId) {
        return deliverableRepository.findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(serviceRequirementId);
    }

    @Transactional
    public Deliverable update(UUID deliverableId, String description, LocalDate dueDate,
                               String assignedTo, String acceptanceCriteria, String status) {
        Deliverable d = deliverableRepository.findById(deliverableId)
            .orElseThrow(() -> new IllegalArgumentException("Deliverable not found: " + deliverableId));
        if (description != null) d.setDescription(description);
        if (dueDate != null) d.setDueDate(dueDate);
        if (assignedTo != null) d.setAssignedTo(assignedTo);
        if (acceptanceCriteria != null) d.setAcceptanceCriteria(acceptanceCriteria);
        if (status != null) d.setStatus(status);
        return deliverableRepository.save(d);
    }

    @Transactional
    public void delete(UUID deliverableId) {
        deliverableRepository.deleteById(deliverableId);
    }
}
