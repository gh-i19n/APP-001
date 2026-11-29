# Brief document export redesign review

1 November 2026

## Research basis

No universal corporate event brief or board-paper template was identified. The redesign follows shared guidance from institutional sources: state the event purpose and outcomes, audience, programme, success measures, resources, ownership and risks; make the opening useful to an executive reader; and clearly distinguish background, recommendations, financial implications, risk and decisions requiring approval.

- [Simon Fraser University event brief guidance](https://www.sfu.ca/ceremonies/toolkit/conceptualization/event-brief.html)
- [Institute of Directors Ireland board-paper preparation guidance](https://www.iodireland.ie/resources-media/media-hub/blog/template-board-paper-preparation)

## Design delivered

PDF and DOCX exports now use one structured projection of the saved brief. The first page identifies the organization and event, gives a purpose summary, flags key undecided facts, states the review focus, and lists the sections. Subsequent numbered sections cover objectives and measures, audience, programme, venue and logistics, scope, communications, production, budget, governance, risks, evaluation, assumptions and open decisions.

Repeated success measures, programme items, deliverables, milestones, risks and decisions render as readable tables with clear headers, alternate row shading and headers repeated after page breaks. Other content remains prose or lists. The Word export uses native headings, lists and tables. Both formats use A4, consistent margins, running page furniture and neutral typography.

Saved content remains a draft for review. Missing facts are labelled for confirmation; proposed values remain identified as proposals; conflicts and unresolved decisions remain visible. Exports contain no AI-origin label or raw prompt. They do not invent board approval, spending authority or settled event details.

## Verification

| Check | Result |
| --- | --- |
| Backend compilation | Gradle `classes` passed through `java -classpath gradle/wrapper/gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain classes --no-daemon --console=plain`. |
| Saved event brief | Rendered Dangote Industries Limited's saved 2027 annual event brief revision 2 through the actual `BriefDraftDocumentGateway` and shared PDF/DOCX renderers. |
| PDF visual review | All 16 A4 pages rendered with Poppler and inspected after the final pagination adjustment. Table continuation headers and page numbering were visible; no clipping was found. |
| DOCX visual review | DOCX was converted to PDF with the bundled LibreOffice and all 15 pages were inspected. Native Word tables repeated their headers on continuation pages; no clipping was found. |
| Content structure | Key event facts, purpose, review focus, section list, objectives, measures, programme, deliverables, risks and open decisions were present in both rendered formats. |
| Provenance and approval | Exported files were checked to keep review status and undecided fields without AI-origin labels or invented approval. |
| Diff hygiene | `git diff --check` passed. The pre-existing seed-script edit was left intact. |

The exact downloaded file was not overwritten. The two reviewed export artifacts were saved separately in the user's Downloads folder. No repository tests were added. The local browser download control was not re-run; generation was verified through the real document gateway and the resulting PDF and DOCX were independently rendered and inspected.

## Mapping failure found during review

The current authored brief failed while mapping its free-text accommodation requirements into a preferred-hotel field. The resulting partial object lacked the required room-count value. The accommodation text now remains planner-review context unless a specific hotel is supplied. A focused harness reproduced the saved snapshot failure before the change and passed after it; the saved source was then retried in Eventorch and reached `READY_FOR_REVIEW`. The four brief chapters remain unconfirmed.
