package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ControlCentreService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ControlCentreResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/events/{eventId}/control")
@RequiredArgsConstructor
public class ControlCentreController {

    private final ControlCentreService controlCentreService;

    @GetMapping("/centre")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_CONTROL_CENTRE')")
    public ResponseEntity<ApiResponse<ControlCentreResponse>> centre(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            ControlCentreResponse.from(controlCentreService.getControlCentre(eventId))));
    }
}
