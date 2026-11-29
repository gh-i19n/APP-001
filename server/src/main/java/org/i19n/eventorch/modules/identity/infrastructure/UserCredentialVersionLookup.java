package org.i19n.eventorch.modules.identity.infrastructure;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.security.CredentialVersionLookup;
import org.springframework.stereotype.Component;

import java.util.OptionalLong;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class UserCredentialVersionLookup implements CredentialVersionLookup {
    private final UserRepository users;

    @Override
    public OptionalLong findCurrentVersion(UUID userId) {
        return users.findById(userId)
            .map(user -> OptionalLong.of(user.getCredentialsVersion()))
            .orElseGet(OptionalLong::empty);
    }
}
