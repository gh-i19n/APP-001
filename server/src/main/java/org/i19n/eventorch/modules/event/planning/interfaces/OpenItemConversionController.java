package org.i19n.eventorch.modules.event.planning.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemConstraintConversionService;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemRiskConversionService;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemServiceConversionService;
import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToConstraintRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToRiskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToServiceRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OpenItemServiceConversionResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/plans/{planId}/open-items")
@RequiredArgsConstructor
public class OpenItemConversionController {

    private final OpenItemServiceConversionService openItemServiceConversionService;
    private final OpenItemConstraintConversionService openItemConstraintConversionService;
    private final OpenItemRiskConversionService openItemRiskConversionService;
    private final TenantContext tenantContext;

    @Operation(summary = "Convert a resolved open item into a service requirement")
    @PostMapping("/{sourceType}/{sourceId}/convert-to-service")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToService(
        @PathVariable UUID planId, @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToServiceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemServiceConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "Convert a resolved open item into a constraint on an existing service")
    @PostMapping("/{sourceType}/{sourceId}/convert-to-constraint")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToConstraint(
        @PathVariable UUID planId, @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToConstraintRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemConstraintConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "Convert a resolved open item into a risk in the risk graph")
    @PostMapping("/{sourceType}/{sourceId}/convert-to-risk")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToRisk(
        @PathVariable UUID planId, @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToRiskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemRiskConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "List open items already converted to service requirements")
    @GetMapping("/service-conversions")
    public ResponseEntity<ApiResponse<List<OpenItemServiceConversionResponse>>> listOpenItemServiceConversions(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            openItemServiceConversionService.list(planId, tenantContext.getOrganizationId())));
    }
}
