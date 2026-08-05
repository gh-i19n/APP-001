package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.AuthorizationAuditService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AuthorizationAuditResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Exposes authorization evidence to event governance members. */
@RestController
@RequestMapping("/api/v1/events/{eventId}/authorization-audit")
@RequiredArgsConstructor
public class AuthorizationAuditController {

    private final AuthorizationAuditService auditService;

    /** Lists recent authorization decisions for one event. */
    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<List<AuthorizationAuditResponse>>> list(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            auditService.list(eventId).stream()
                .map(AuthorizationAuditResponse::from)
                .toList()));
    }
}
