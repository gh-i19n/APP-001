package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CloseoutService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CloseoutChecklistResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/events/{eventId}/closeout")
@RequiredArgsConstructor
public class CloseoutController {

    private final CloseoutService closeoutService;

    @GetMapping("/checklist")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<CloseoutChecklistResponse>> checklist(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CloseoutChecklistResponse.from(closeoutService.getChecklist(eventId))));
    }
}
