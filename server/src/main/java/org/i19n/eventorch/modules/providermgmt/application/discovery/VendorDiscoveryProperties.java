package org.i19n.eventorch.modules.providermgmt.application.discovery;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "eventorch.vendor-discovery")
public record VendorDiscoveryProperties(
    String geoapifyApiKey,
    int timeoutSeconds
) {}
