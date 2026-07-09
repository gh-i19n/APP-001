package org.i19n.eventorch.shared.email;

public record EmailMessage(
    String to,
    String subject,
    String html
) {}
