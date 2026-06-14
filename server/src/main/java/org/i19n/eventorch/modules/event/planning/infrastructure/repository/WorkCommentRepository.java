package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.WorkCommentPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface WorkCommentRepository extends JpaRepository<WorkComment, UUID>, WorkCommentPort {
    @Override
    default WorkComment saveComment(WorkComment comment) {
        return save(comment);
    }
}
