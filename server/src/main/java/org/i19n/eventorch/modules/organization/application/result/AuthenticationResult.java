package org.i19n.eventorch.modules.organization.application.result;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.model.User;

@Getter
@RequiredArgsConstructor
public class AuthenticationResult {

    private final User user;
    private final String accessToken;
    private final String refreshToken;
    private final long expiresIn;
}
