package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.EventTeamMemberService;
import org.i19n.eventorch.modules.event.interfaces.dto.AddTeamMemberRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.EventTeamMemberResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateTeamMemberRequest;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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

    @GetMapping
    public ResponseEntity<ApiResponse<List<EventTeamMemberResponse>>> list(
        @PathVariable UUID eventId
    ) {
        List<EventTeamMemberResponse> members = teamMemberService.listForEvent(eventId)
            .stream().map(EventTeamMemberResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(members));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EventTeamMemberResponse>> add(
        @PathVariable UUID eventId,
        @Valid @RequestBody AddTeamMemberRequest request
    ) {
        var member = teamMemberService.add(
            eventId, request.name(), request.email(), request.role(),
            request.orgType(), request.layer(), request.userId()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(EventTeamMemberResponse.from(member)));
    }

    @PatchMapping("/{memberId}")
    public ResponseEntity<ApiResponse<EventTeamMemberResponse>> update(
        @PathVariable UUID eventId,
        @PathVariable UUID memberId,
        @Valid @RequestBody UpdateTeamMemberRequest request
    ) {
        var member = teamMemberService.update(
            eventId, memberId, request.name(), request.email(), request.role(),
            request.orgType(), request.layer(), request.userId()
        );
        return ResponseEntity.ok(ApiResponse.success(EventTeamMemberResponse.from(member)));
    }

    @DeleteMapping("/{memberId}")
    public ResponseEntity<ApiResponse<Void>> remove(
        @PathVariable UUID eventId,
        @PathVariable UUID memberId
    ) {
        teamMemberService.remove(eventId, memberId);
        return ResponseEntity.noContent().build();
    }
}
