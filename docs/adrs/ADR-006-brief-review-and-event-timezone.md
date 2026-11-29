# ADR-006 — Explicit Brief review and trustworthy event timezones

Date: 2026-09-27  
Status: Implemented in the working tree; migration and runtime verification outstanding.

## Context

The Brief Understanding combined contradictions and advisory extraction assumptions under one warning. Clearing the items could silently confirm an internal review chapter, and the UI permitted the panel to disappear for an editor who could not confirm that chapter. The backend acknowledgement also returned success when its target had gone stale.

Brief-created events started with `UTC`, even when the Brief Understanding had no timezone. The event projection only replaced that default when extraction found a valid zone. Manual event creation used a browser timezone, and timezone fields were free text.

## Decisions

1. Keep contradictions and extraction/review notes visually distinct. Resolve brief-version contradictions through the Brief contradictions workflow. Label advisory items as review notes and make the action explicit (`Mark reviewed`, or `Confirm timezone` for a country-based inference).
2. Do not confirm the review chapter automatically. An approver explicitly confirms after all review notes and contradictions have been handled. Editors without approval permission see that approval remains pending.
3. Enforce the review chapter precondition in the backend as well as the UI. A stale review-note acknowledgement returns not found instead of succeeding without a change.
4. Treat an unknown event timezone as null. Do not use `UTC` as an implicit event timezone. Existing brief-created `UTC` values are cleared only when their current Understanding has no timezone; source-captured timezone values are preserved. Other existing UTC values remain unchanged because their provenance cannot be established safely.
5. Use a shared searchable timezone combobox populated with the browser's supported IANA timezone IDs, with a conservative fallback list. Show a city-oriented GMT offset label and the runtime's timezone name while retaining the IANA identifier as the stored value. Search matches city, timezone name, offset, and raw identifier. When used inside a modal, render the popup inside that dialog so its scroll lock does not block list scrolling. Server-side event writes validate timezone IDs.
6. Infer a timezone from a venue country only when the country is present in source text associated with the venue and the timezone database maps that country to exactly one canonical zone. Mark that inference for planner review. Date/time alone and multi-zone countries do not produce a timezone guess.

## Consequences and limits

- New brief-created events can remain unresolved until the Brief states a timezone, a safe single-zone country inference is available, or a planner selects a timezone.
- City-level inference inside multi-zone countries is not implemented. It requires a trustworthy location-to-timezone resolver; the system does not silently call a geocoding provider or use the planner's browser location.
- Older rows with an actual or fallback UTC value cannot all be classified. The migration preserves non-brief UTC rows and brief rows whose Understanding explicitly contains a timezone.
- A full JavaScript and backend timezone database version alignment is not guaranteed; both use IANA identifiers, while each runtime supplies its own timezone list/rules.
