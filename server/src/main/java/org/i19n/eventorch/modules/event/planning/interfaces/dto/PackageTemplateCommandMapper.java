package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.DeliveryPackageCommandService;

import java.util.List;

/** Converts HTTP package template requests to non-null application commands. */
public final class PackageTemplateCommandMapper {
    private PackageTemplateCommandMapper() {}

    /** Maps one package and its reviewed template children. */
    public static DeliveryPackageCommandService.CreatePackageCommand create(
        CoordinationCommercialRequests.CreatePackage request
    ) {
        var contents = contents(new CoordinationCommercialRequests.ApplyTemplateContents(
            request.budgetPurposes(), request.providerServices(), request.deliverables(), request.tasks()));
        return new DeliveryPackageCommandService.CreatePackageCommand(
            request.name(), request.outcome(), request.scope(), request.deliveryStrategy(),
            request.budgetTreatment(), request.reportingCategory(), request.sourceType(),
            request.sourceReference(), request.targetStartDate(), request.targetEndDate(),
            null, request.accountableTeamMemberId(), contents.budgetPurposes(),
            contents.providerServices(), contents.deliverables(), contents.tasks());
    }

    /** Maps optional template lists to application commands. */
    public static DeliveryPackageCommandService.TemplateContentsCommand contents(
        CoordinationCommercialRequests.ApplyTemplateContents request
    ) {
        return new DeliveryPackageCommandService.TemplateContentsCommand(
            request.budgetPurposes() == null ? List.of() : request.budgetPurposes().stream()
                .map(item -> new DeliveryPackageCommandService.InitialBudgetPurpose(
                    item.label(), item.amount())).toList(),
            request.providerServices() == null ? List.of() : request.providerServices().stream()
                .map(item -> new DeliveryPackageCommandService.InitialProviderService(
                    item.name(), item.brief(), item.estimatedAmount(), item.completionCheck(),
                    item.targetDeliveryDate(), item.scheduleWindow(),
                    deliverables(item.deliverables()))).toList(),
            deliverables(request.deliverables()),
            request.tasks() == null ? List.of() : request.tasks().stream()
                .map(item -> new DeliveryPackageCommandService.InitialTask(item.title())).toList());
    }

    /** Maps optional deliverables to the application contract. */
    private static List<DeliveryPackageCommandService.InitialDeliverable> deliverables(
        List<CoordinationCommercialRequests.InitialDeliverable> items
    ) {
        return items == null ? List.of() : items.stream()
            .map(item -> new DeliveryPackageCommandService.InitialDeliverable(
                item.name(), item.description(), item.acceptanceCriteria())).toList();
    }
}
