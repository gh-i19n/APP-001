package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceTaskRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ServiceTaskService {

    private final ServiceTaskRepository taskRepository;
    private final TenantContext tenantContext;

    @Transactional
    public ServiceTask create(UUID serviceRequirementId, String title, String description,
                               String priority, UUID assignedTo, LocalDate dueDate) {
        ServiceTask t = new ServiceTask();
        t.setServiceRequirementId(serviceRequirementId);
        t.setTitle(title);
        t.setDescription(description);
        t.setPriority(priority != null ? priority : "MEDIUM");
        t.setAssignedTo(assignedTo);
        t.setDueDate(dueDate);
        t.setSortOrder(taskRepository.findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(serviceRequirementId).size());
        t.setCreatedBy(tenantContext.getUserId());
        return taskRepository.save(t);
    }

    @Transactional(readOnly = true)
    public List<ServiceTask> listByServiceRequirement(UUID serviceRequirementId) {
        return taskRepository.findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(serviceRequirementId);
    }

    @Transactional
    public ServiceTask update(UUID taskId, String title, String description, String status,
                               String priority, UUID assignedTo, LocalDate dueDate) {
        ServiceTask t = taskRepository.findById(taskId)
            .orElseThrow(() -> new IllegalArgumentException("Task not found: " + taskId));
        if (title != null) t.setTitle(title);
        if (description != null) t.setDescription(description);
        if (status != null) t.setStatus(status);
        if (priority != null) t.setPriority(priority);
        if (assignedTo != null) t.setAssignedTo(assignedTo);
        if (dueDate != null) t.setDueDate(dueDate);
        return taskRepository.save(t);
    }

    @Transactional
    public void delete(UUID taskId) {
        taskRepository.deleteById(taskId);
    }
}
