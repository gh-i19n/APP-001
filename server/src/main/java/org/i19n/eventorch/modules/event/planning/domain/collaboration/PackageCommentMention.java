package org.i19n.eventorch.modules.event.planning.domain.collaboration;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/** Links one saved package comment to the exact package members it notifies. */
@Entity
@Table(name = "package_comment_mentions")
@IdClass(PackageCommentMention.Key.class)
@Getter
@Setter
@NoArgsConstructor
public class PackageCommentMention {

    @Id
    @Column(name = "comment_id", nullable = false)
    private UUID commentId;

    @Id
    @Column(name = "package_member_id", nullable = false)
    private UUID packageMemberId;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    /** Composite identity used by JPA for one comment/member mention pair. */
    public static class Key implements Serializable {
        private UUID commentId;
        private UUID packageMemberId;

        /** Required by JPA when rebuilding the composite identity. */
        public Key() {}

        /** Compares both columns because either one can repeat independently. */
        @Override
        public boolean equals(Object candidate) {
            if (this == candidate) return true;
            if (!(candidate instanceof Key other)) return false;
            return Objects.equals(commentId, other.commentId)
                && Objects.equals(packageMemberId, other.packageMemberId);
        }

        /** Hashes the same columns used by equals for stable entity identity. */
        @Override
        public int hashCode() {
            return Objects.hash(commentId, packageMemberId);
        }
    }
}
