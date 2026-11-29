package org.i19n.eventorch.modules.event.planning.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemRiskConversionService;
import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemConversion;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToRiskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OpenItemConversionResponse;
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

    private final OpenItemRiskConversionService openItemRiskConversionService;
    private final TenantContext tenantContext;

    @Operation(summary = "Convert a resolved open item into a risk in the risk graph")
    @PostMapping("/{sourceType}/{sourceId}/convert-to-risk")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<OpenItemConversionResponse>> convertOpenItemToRisk(
        @PathVariable UUID planId, @PathVariable OpenItemConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToRiskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemRiskConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "List open items converted to risks")
    @GetMapping("/risk-conversions")
    public ResponseEntity<ApiResponse<List<OpenItemConversionResponse>>> listOpenItemRiskConversions(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            openItemRiskConversionService.list(planId, tenantContext.getOrganizationId())));
    }
}
