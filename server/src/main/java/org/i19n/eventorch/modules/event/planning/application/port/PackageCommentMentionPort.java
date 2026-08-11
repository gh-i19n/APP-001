package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.PackageCommentMention;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Persistence boundary for package-scoped comment mentions. */
public interface PackageCommentMentionPort {

    /** Saves the validated mention set created with a comment. */
    List<PackageCommentMention> saveMentions(
        Collection<PackageCommentMention> mentions
    );

    /** Loads mentions for all comments returned in one package feed. */
    List<PackageCommentMention> findByCommentIdIn(Collection<UUID> commentIds);
}
