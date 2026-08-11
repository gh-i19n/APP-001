package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.PackageCommentMentionPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.PackageCommentMention;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** JPA adapter for exact package-member mentions on discussion comments. */
public interface PackageCommentMentionRepository
    extends JpaRepository<PackageCommentMention, PackageCommentMention.Key>,
    PackageCommentMentionPort {

    /** Spring Data query used by the package feed. */
    List<PackageCommentMention> findByCommentIdIn(Collection<UUID> commentIds);

    /** Keeps bulk persistence behind the application port. */
    @Override
    default List<PackageCommentMention> saveMentions(
        Collection<PackageCommentMention> mentions
    ) {
        return saveAll(mentions);
    }
}
