package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.EventTeamMemberService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AddTeamMemberRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventTeamMemberResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateTeamMemberRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/team")
@RequiredArgsConstructor
public class EventTeamMemberController {

    private final EventTeamMemberService teamMemberService;
    private final EventService eventService;

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<List<EventTeamMemberResponse>>> list(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        List<EventTeamMemberResponse> members = teamMemberService.listForEvent(resolvedId)
            .stream().map(EventTeamMemberResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(members));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<EventTeamMemberResponse>> add(
        @PathVariable String eventId,
        @Valid @RequestBody AddTeamMemberRequest request
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var member = teamMemberService.add(
            resolvedId, request.name(), request.email(), request.role(),
            request.orgType(), request.layer(), request.userId(), request.eventRole()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(EventTeamMemberResponse.from(member)));
    }

    @PatchMapping("/{memberId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<EventTeamMemberResponse>> update(
        @PathVariable String eventId,
        @PathVariable UUID memberId,
        @Valid @RequestBody UpdateTeamMemberRequest request
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var member = teamMemberService.update(
            resolvedId, memberId, request.name(), request.email(), request.role(),
            request.orgType(), request.layer(), request.userId(), request.eventRole()
        );
        return ResponseEntity.ok(ApiResponse.success(EventTeamMemberResponse.from(member)));
    }

    @DeleteMapping("/{memberId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<Void>> remove(
        @PathVariable String eventId,
        @PathVariable UUID memberId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        teamMemberService.remove(resolvedId, memberId);
        return ResponseEntity.noContent().build();
    }
}
