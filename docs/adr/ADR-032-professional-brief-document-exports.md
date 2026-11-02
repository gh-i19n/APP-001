# ADR-032: Professional brief exports and internal provenance

## Status

Implemented on 1 November 2026 following the user's request to improve PDF presentation and remove AI suggestion labels from saved documents.

## Decision

- PDF, DOCX and copied text use one reader-facing projection of the saved revision. Exported field labels and values do not include AI origin, adoption status or authoring instructions.
- Canonical revision JSON and the structured planning handoff retain origin, disposition and source evidence. Saving or downloading a brief does not change field assertions or grant approval.
- Export the saved content under a neutral `For review` status. Keep actual assumptions, conflicts and open decisions. Group missing fields within each section under `Details to confirm`; omit fields explicitly marked not applicable. Do not invent board approval or settle undecided dates, venues, attendance, budgets or authority.
- Remove the raw prompt appendix from reader-facing documents. Keep the original description in the saved draft and canonical snapshot.
- The generated source attached during planner handoff uses the same clean text export, alongside the full structured snapshot.
- Reuse the section PDF/DOCX renderers. Use a compact opening with content on the first page, neutral typography, numbered sections, readable labels, native Word headings and lists, running headers and page counts. The opening includes the purpose, key facts, review focus and section guide. Recognized success measures, programme, deliverables, milestones, risks and open decisions use structured tables with repeating headers. PDF pagination wraps labels and long tokens and allows long field values to continue across pages.
- Package the licensed DejaVu Sans fonts for reproducible PDF output, including currency symbols and extended Latin characters. Use A4 pages consistently with the established PDF export.

The layout was informed by [Simon Fraser University event brief guidance](https://www.sfu.ca/ceremonies/toolkit/conceptualization/event-brief.html) and [Institute of Directors Ireland guidance on preparing board papers](https://www.iodireland.ie/resources-media/media-hub/blog/template-board-paper-preparation). These are institutional references, not a claim that one mandatory template exists across industries. The export remains an event brief; a board owner must decide what approval or decision the final paper requests.

## Verification

The saved Dangote Industries Limited 2027 annual event brief was rendered through the export gateway. All 16 PDF pages and all 15 Word-rendered pages were inspected after pagination changes. Both formats use the same section/table projection. The backend `classes` task passed. The saved brief was retried through the local app after fixing a separate authored-brief mapping failure; its review remained pending. See the [implementation report](../engineering/brief-document-export-review-2026-11-01.md) for artifact, content, and runtime evidence.
