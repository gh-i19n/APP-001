package org.i19n.eventorch.modules.provider.application.command;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.provider.domain.enums.ProviderCategory;

@Getter
@RequiredArgsConstructor
public class UpdateProviderCommand {

    private final String name;
    private final ProviderCategory category;
    private final String eventTypes;
    private final String location;
    private final String contactEmail;
    private final String contactPhone;
    private final String description;
    private final String website;
    private final Boolean active;
    private final Integer rating;
}
