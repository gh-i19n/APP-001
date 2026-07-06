package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrganizationMemberService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public record MemberDto(UUID id, String firstName, String lastName, String email, String role) {}

    public List<MemberDto> listMembers(UUID organizationId) {
        return userRepository.findByOrganizationIdOrderByLastNameAscFirstNameAsc(organizationId).stream()
            .map(u -> new MemberDto(u.getId(), u.getFirstName(), u.getLastName(), u.getEmail(), u.getRole()))
            .toList();
    }

    @Transactional
    public MemberDto addMember(UUID organizationId, String firstName, String lastName, String email) {
        String normalizedEmail = email.trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("A user with email " + email + " is already registered.");
        }
        User user = new User();
        user.setOrganizationId(organizationId);
        user.setFirstName(firstName.trim());
        user.setLastName(lastName.trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        user.setRole("ORG_MEMBER");
        User saved = userRepository.save(user);
        return new MemberDto(saved.getId(), saved.getFirstName(), saved.getLastName(), saved.getEmail(), saved.getRole());
    }

    @Transactional
    public MemberDto updateMemberRole(UUID organizationId, UUID memberId, String role) {
        if (!"ORG_ADMIN".equals(role) && !"ORG_MEMBER".equals(role)) {
            throw new IllegalArgumentException("Role must be ORG_ADMIN or ORG_MEMBER");
        }
        User user = userRepository.findByIdAndOrganizationId(memberId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Member not found: " + memberId));
        user.setRole(role);
        User saved = userRepository.save(user);
        return new MemberDto(saved.getId(), saved.getFirstName(), saved.getLastName(), saved.getEmail(), saved.getRole());
    }

    @Transactional
    public void removeMember(UUID organizationId, UUID memberId) {
        User user = userRepository.findByIdAndOrganizationId(memberId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Member not found: " + memberId));
        userRepository.delete(user);
    }
}
