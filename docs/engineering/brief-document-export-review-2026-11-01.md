# Brief document export review

1 November 2026

## Delivered changes

Saved PDF, DOCX and copied text now use a clean document projection. Field origin and adoption labels, raw authoring prompts and authoring instructions are omitted. Actual assumptions, conflicts and unresolved information remain visible. Canonical revision JSON and structured planning snapshots retain their provenance and assertions.

The existing section renderers now use a compact opening with content on the first page, neutral typography, numbered headings, consistent margins and running headers and page counts. PDF labels and long tokens wrap; long field values continue across pages. Short lists stay together where practical. Word uses native title/heading styles, native bullets, widow control and page fields. The generated text attached during planner handoff uses the same reader-facing projection.

Dates and budgets receive readable formatting. Missing fields are grouped within each section as `Details to confirm`; fields explicitly marked not applicable are omitted. PDF fonts are bundled with their license for reproducible currency and extended Latin text rendering.

See [ADR-032](../adr/ADR-032-professional-brief-document-exports.md).

## Verification evidence

| Check | Result |
| --- | --- |
| Backend main compilation and resources | Gradle `classes` passed using `java -classpath gradle/wrapper/gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain classes --no-daemon --console=plain`. The pre-existing dirty wrapper script was preserved. |
| Saved Meridian revision 2 | Read the existing draft snapshot without modifying it and rendered it through `BriefDraftDocumentGateway` and the actual shared renderers. |
| PDF visual review | All 5 pages rendered with Poppler and inspected. Compact opening, readable labels, neutral headings, lists and page furniture are present. |
| Word visual review | Rendered the generated DOCX with the bundled `render_docx.py` and LibreOffice. Inspected all 4 final pages after adjusting spacing and short-list pagination. |
| Content preservation | Compared every populated saved field with normalized PDF extraction, allowing date and number formatting. All matched. |
| Export labels | PDF, DOCX XML and copied text contain no generated origin/adoption labels or AI suggestion annotations. |
| PDF layout boundaries | Character bounding boxes stay within page margins for the saved brief, a 7-page long-content sample and a 3-page undecided template. Page counts match every footer. |
| Long-content and glyph checks | Long titles, wrapped labels, an unbroken URL and multi-page paragraphs/lists retain end markers. Naira, euro and pound symbols, extended Latin names and the greater-than-or-equal symbol render and extract correctly. |
| Word structure | Native title, heading, numbering and PAGE/NUMPAGES fields are present. |
| Frontend copy feedback | Targeted ESLint passed for `brief-builder.tsx`. |
| Diff review | `git diff --check` passed; existing unrelated work was preserved. |

Temporary direct-render checks were used; no repository tests were added. No model generation, outbound message, migration, release or deployment was performed. The browser download flow and a new planner handoff were not exercised live; Eventorch was not listening on its frontend/backend ports during this review. This evidence covers generated document files and main-source compilation.
