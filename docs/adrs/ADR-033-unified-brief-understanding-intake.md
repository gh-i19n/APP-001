# ADR-033: One document intake engine for Brief Understanding

## Status

Implemented on 1 November 2026 following the user's instruction to analyze and fix the Brief Builder handoff. This supersedes ADR-030's direct structured mapping decision and ADR-031's planning-path adapter. It is not release approval. Runtime/manual verification remains outstanding.

## Context

Brief Builder produced a source document but conversion bypassed file extraction and provider analysis. A snapshot mapper filled corporate normalization fields directly, put remaining narrative into assumptions, disabled normal timezone inference, and overrode event provenance. Generated attempts began at validation. A manually uploaded export therefore used a different interpretation engine from the same saved revision's automatic handoff.

## Decision

- All source origins use `BriefAttemptService`, `BriefFileExtractionService`, `DefaultBriefAnalysisPipeline`, `BriefFactCompiler.compile`, and guarded `BriefIngestionService.publish`. Generated origin describes evidence; it never selects processing policy.
- Automatic handoff renders the selected immutable revision through the existing DOCX export port and submits its bytes as an ordinary uploaded file. The user does not need to download/re-upload the same document. Save/export alone creates no event or analysis attempt.
- Retain transactional event/source/attempt/conversion receipt, same-actor/workspace replay resolution, capability/revision/eligibility/purpose/creation checks and normal worker reauthorization. File-read/provider failures retain the saved source for normal retry.
- Retain `GENERATED` origin, authoring revision and snapshot for audit and guest-cleanup independence. Snapshot attachment must not mark the file read or override its raw text. Existing migrations, stored sources and published Understanding/history are not rewritten.
- Every claimed attempt begins at `READING`, then uses ordinary `ANALYZING` and `VALIDATING` stages. Latest-source retries, including legacy generated sources, use that same engine and their retained readable text/file.
- Remove the direct snapshot mapper, authored compiler mode, generated-only event-metadata overrides and normalization paths from the authoring taxonomy. Normal source-backed projection determines field evidence for every source. Authoring origin remains in the retained source snapshot.
- Reader-facing exports distinguish unadopted content as `Proposed` and retain undecided details without displaying AI provenance labels. The automatic source and manually downloaded document share this representation.
- Reuse the existing progress composition in the builder. Advance to Concept / Brief only after `READY_FOR_REVIEW`. Receipt success alone is not analysis success, and analysis success is not planner/client confirmation. Poll failure explains uncertainty and offers status refresh or access to the same event.

## Consequences

The configured corporate analysis provider, its availability, classification policy, limits, fallback behavior and latency now apply to generated documents exactly as to uploads. One policy/schema/path improves consistency; independent AI runs can still produce different wording.

Legacy published results remain unchanged until an authorized explicit retry/upload. A legacy generated TXT source is analyzed from its saved source on retry instead of reconstructed or silently re-exported. No new table, migration, queue, framework, API contract or authorization capability is introduced.

## Evidence

See [the subsystem review](../engineering/brief-builder-intake-subsystem-review-2026-11-01.md) for the pre-change model, corrected model, evidence, ordered implementation plan and static verification boundary.
