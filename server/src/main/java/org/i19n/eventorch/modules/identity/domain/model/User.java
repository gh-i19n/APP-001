package org.i19n.eventorch.modules.identity.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;

/**
 * A global identity: one login per email, org-free. Which organizations this
 * person belongs to — and what they may do in each — lives exclusively on
 * {@link OrganizationMembership}; nothing org- or role-shaped belongs here.
 */
@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User extends BaseEntity {

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "first_name", nullable = false)
    private String firstName;

    @Column(name = "last_name", nullable = false)
    private String lastName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    @Column(name = "onboarding_completed", nullable = false)
    private boolean onboardingCompleted = false;

    @Column(name = "user_type")
    private String userType;

    /** Incremented whenever credentials change so issued access tokens can be invalidated. */
    @Column(name = "credentials_version", nullable = false)
    private long credentialsVersion = 0L;
}
