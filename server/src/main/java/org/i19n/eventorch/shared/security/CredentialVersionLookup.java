package org.i19n.eventorch.shared.security;

import java.util.OptionalLong;
import java.util.UUID;

/** Security boundary for invalidating access tokens after credential changes. */
public interface CredentialVersionLookup {
    OptionalLong findCurrentVersion(UUID userId);
}
