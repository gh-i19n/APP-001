# ADR-032: Professional brief exports and internal provenance

## Status

Accepted for implementation on 1 November 2026 following the user's request to improve PDF presentation and remove AI suggestion labels from saved documents.

## Decision

- PDF, DOCX and copied text use one reader-facing projection of the saved revision. Exported field labels and values do not include AI origin, adoption status or authoring instructions.
- Canonical revision JSON and the structured planning handoff retain origin, disposition and source evidence. Saving or downloading a brief does not change field assertions or grant approval.
- Export the saved content under a neutral `Working brief` status. Keep actual assumptions, conflicts and open decisions. Group missing fields within each section under `Details to confirm`; omit fields explicitly marked not applicable.
- Remove the raw prompt appendix from reader-facing documents. Keep the original description in the saved draft and canonical snapshot.
- The generated source attached during planner handoff uses the same clean text export, alongside the full structured snapshot.
- Reuse the section PDF/DOCX renderers. Use a compact opening with content on the first page, neutral typography, numbered sections, readable labels, native Word headings and lists, running headers and page counts. PDF pagination wraps labels and long tokens and allows long field values to continue across pages.
- Package the licensed DejaVu Sans fonts for reproducible PDF output, including currency symbols and extended Latin characters. Use A4 pages consistently with the established PDF export.

## Verification

The saved Meridian revision was rendered through the real export gateway and its PDF and DOCX page images inspected. Text preservation, absence of provenance labels, long titles and labels, unbroken values, long field content, unknown fields and non-ASCII currency text were checked. See the [implementation report](../engineering/brief-document-export-review-2026-11-01.md) for evidence and runtime limits.
