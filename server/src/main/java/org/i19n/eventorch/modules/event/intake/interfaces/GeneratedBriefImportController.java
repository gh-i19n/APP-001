package org.i19n.eventorch.modules.event.intake.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.ImportGeneratedBriefService;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/brief-draft-imports")
@RequiredArgsConstructor
public class GeneratedBriefImportController {
    private final ImportGeneratedBriefService service;
    public record Import(@NotNull UUID draftId, @Min(1) int revision) {}
    @PostMapping
    public ResponseEntity<?> create(@RequestHeader("X-Brief-Capability") String capability,
                                    @RequestHeader("Idempotency-Key") UUID key, @Valid @RequestBody Import request) {
        return ResponseEntity.accepted().header("Cache-Control","no-store")
            .body(ApiResponse.success(service.importDraft(capability,request.draftId(),request.revision(),key)));
    }
    @GetMapping("/{draftId}")
    public ResponseEntity<?> resolve(@PathVariable UUID draftId) {
        return ResponseEntity.ok().header("Cache-Control","no-store").body(ApiResponse.success(service.resolve(draftId)));
    }
}
