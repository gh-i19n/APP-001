package org.i19n.eventorch.modules.briefauthoring.interfaces;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.briefauthoring.application.BriefDraftService;
import org.i19n.eventorch.modules.briefauthoring.application.port.BriefDraftExportPort;
import org.i19n.eventorch.modules.briefauthoring.domain.BriefContent.Disposition;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1/public/brief-drafts")
@RequiredArgsConstructor
public class BriefDraftController {
    private final BriefDraftService service;
    private final BriefDraftExportPort exports;
    public record Create(@NotBlank @Size(min=10,max=4000) String intent, boolean manual) {}
    // Empty instructions retry a failed first generation; the service guards that state.
    public record Generate(@Min(0) int revision, @NotNull @Size(max=4000) String instruction) {}
    public record Edit(@NotBlank String key, @Size(max=2000) String value, Disposition disposition) {}
    public record Save(@Min(0) int revision, @Size(max=64) List<@Valid Edit> edits, Integer restoreRevision, UUID proposalId) {}

    @ModelAttribute
    public void noCache(HttpServletResponse response) { response.setHeader("Cache-Control", "no-store"); response.setHeader("Referrer-Policy", "no-referrer"); }
    @PostMapping("/session")
    public ResponseEntity<?> session(HttpServletRequest request) {
        // The capability only crosses this response to the same-origin BFF, which puts it in an HttpOnly cookie.
        return ResponseEntity.ok(Map.of("capability", service.bootstrap(request.getRemoteAddr())));
    }
    @PostMapping
    public ResponseEntity<?> create(@RequestHeader("X-Brief-Capability") String capability, @RequestHeader("Idempotency-Key") UUID key, @Valid @RequestBody Create request) {
        return ResponseEntity.accepted().body(ApiResponse.success(service.create(capability, key, request.intent(), request.manual())));
    }
    @GetMapping("/{id}")
    public ResponseEntity<?> get(@RequestHeader("X-Brief-Capability") String capability, @PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.get(capability, id)));
    }
    @PatchMapping("/{id}")
    public ResponseEntity<?> save(@RequestHeader("X-Brief-Capability") String capability, @PathVariable UUID id, @Valid @RequestBody Save request) {
        return ResponseEntity.ok(ApiResponse.success(service.save(capability, id, request.revision(),
            request.edits() == null ? null : request.edits().stream().map(e -> new BriefDraftService.Edit(e.key(),e.value(),e.disposition())).toList(), request.restoreRevision(), request.proposalId())));
    }
    @PostMapping("/{id}/generations")
    public ResponseEntity<?> generate(@RequestHeader("X-Brief-Capability") String capability, @RequestHeader("Idempotency-Key") UUID key, @PathVariable UUID id, @Valid @RequestBody Generate request) {
        return ResponseEntity.accepted().body(ApiResponse.success(service.generate(capability,id,request.revision(),key,request.instruction())));
    }
    @PostMapping("/{id}/generations/{attemptId}/cancel")
    public ResponseEntity<?> cancel(@RequestHeader("X-Brief-Capability") String capability, @PathVariable UUID id, @PathVariable UUID attemptId) {
        return ResponseEntity.ok(ApiResponse.success(service.cancel(capability,id,attemptId)));
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@RequestHeader("X-Brief-Capability") String capability, @PathVariable UUID id) {
        service.delete(capability,id); return ResponseEntity.noContent().build();
    }
    @PostMapping("/{id}/generations/{attemptId}/dismiss")
    public ResponseEntity<?> dismiss(@RequestHeader("X-Brief-Capability") String capability, @PathVariable UUID id, @PathVariable UUID attemptId) {
        return ResponseEntity.ok(ApiResponse.success(service.dismiss(capability,id,attemptId)));
    }
    @PostMapping("/{id}/export")
    public ResponseEntity<byte[]> export(@RequestHeader("X-Brief-Capability") String capability, @PathVariable UUID id,
                                         @RequestParam int revision, @RequestParam(defaultValue="docx") String format) {
        var document = exports.export(service.exportSnapshot(capability,id,revision),format);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(document.contentType()))
            .header("Content-Disposition", "attachment; filename=\"event-brief-r"+revision+"."+document.extension()+"\"")
            .body(document.bytes());
    }
}
