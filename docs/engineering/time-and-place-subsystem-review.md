# Subsystem Review: Application Time and Place Handling

## 1. Executive Summary

This cross-cutting subsystem records real-world actions, preserves event calendar data, and presents dates and times across the planner, supplier, and client applications. The source of truth is split correctly between UTC instants for actions and `LocalDate` values for dates, but presentation and deadline logic did not consistently respect those types.

The latest commercial-history records are stored on **17 October 2026 in UTC**. The current machine is **18 October 2026, Africa/Lagos** and PostgreSQL is **18 October 2026, UTC**; their current instants agree. On 17 October, `Europe/London` is BST and `Africa/Lagos` is WAT, both UTC+1. Therefore `2026-10-17 21:01 UTC` is 17 October at 22:01 in either zone. The old screen used the event's London zone to label a user-facing action timestamp, so it showed `BST`; that label was inappropriate for the viewer. The date itself comes from the persisted action instant and will remain October 17 when displayed in Lagos. Current evidence cannot establish whether the action was actually performed on October 17 or whether the host clock was wrong at that earlier moment.

Shared viewer-local and calendar-date formatters have now been added and applied to the commercial history and multiple event, supplier, client, and coordination date displays. This is a partial application-wide correction. Backend deadline rules still use the server JVM's current date in several places, and timezone-sensitive server rendering has not been runtime-verified. Historical records were not rewritten.

## 2. Scope

**Included responsibilities.** UTC instant creation and persistence; event timezone ownership; browser locale/timezone detection; formatting of instants and date-only values; current-day comparisons; and time-related behavior in planner, client, and supplier journeys.

**Excluded responsibilities.** Correcting the operating-system clock, deciding or changing event venues, rewriting historical audit data, geolocation/IP lookup, and unrelated notification, procurement, or event-workflow behavior.

**Related subsystems.** Event setup and timezone selection, procurement and commercial ledger, approvals, planning deadlines, notifications, collaboration activity, document history, and Next.js server rendering. ADR-006 establishes the event timezone boundary for event scheduling and says the app must not infer physical venue location from a planner's browser.

## 3. Current Behavioral Model

### Purpose

Represent when actions happened and which calendar day a date refers to, while showing the information in a useful local context. The current implementation mixes this with event-local schedule context in some UI and server rules.

### Actors

- **Planner, client, and supplier:** read dates and timestamps in their browser; their device/browser supplies locale and timezone to `Intl`.
- **Eventorch API:** records action instants and returns them as ISO timestamps; accepts and returns event dates and deadlines as `LocalDate` values.
- **PostgreSQL:** persists instants using `timestamp with time zone` and calendar dates using `date`.
- **Scheduled jobs:** evaluate due dates using the backend JVM's current date; they have no viewer context.
- **Event timezone setting:** supplies event-local context for event schedules, independent of the viewer's current timezone.

### Entry

- Planner screens such as the service workspace load API responses containing action timestamps, due dates, and event dates.
- Supplier and client portals render event dates, deadlines, responses, and decisions.
- Event setup exposes a timezone selector. It is an event property; it does not represent or persist the current viewer's location.
- Backend commands and scheduled jobs create or evaluate time-related records.
- A missing event timezone remains possible. The implementation must not silently treat a missing venue timezone as a discovered physical location.

### Journey

1. A user completes an action.
2. The API service records an `Instant` (for example `Instant.now()`), persists it, and returns an ISO timestamp.
3. The client formats that instant using its locale and timezone.
4. A calendar date such as a delivery date is stored and returned as a date-only value; the client formats it without converting it into another day.
5. Event schedule semantics use the event's configured IANA timezone.

The displayed commercial history follows the same path, except that its timestamp formatter previously received the event timezone and labeled viewer activity as event-local time.

### Actions

- **Create/approve/respond/record:** backend service writes an instant. Procurement examples include response timestamps and award approval timestamps.
- **Read activity/commercial history:** frontend selects the relevant persisted instant and formats it for the viewer.
- **Set/edit event timezone:** planner supplies the event's timezone through event setup/edit. This affects event context, not the viewer's locale.
- **Evaluate a deadline:** backend compares a `LocalDate` with `LocalDate.now()` at multiple call sites. That uses the JVM default zone, not necessarily the event zone or a particular viewer's zone.
- **View a calendar date:** some paths previously constructed JavaScript `Date` values from date-only strings or forced a locale; those paths have been migrated to shared helpers in this change.

### States

- **Instant:** a point on the UTC timeline, persisted with a timezone-aware database type.
- **Calendar date:** a civil date with no time or timezone, persisted as SQL `date` / Java `LocalDate`.
- **Event timezone:** an optional IANA zone for event-local schedule meaning.
- **Viewer context:** available in a browser through `Intl`; no user-profile timezone/locale field was found.
- **Unknown or invalid context:** missing event timezone is representable; malformed timestamp/date values may be rejected by the new helper or shown via caller fallback.

### Transitions

- `User action → API service writes Instant → PostgreSQL timestamptz → ISO response → viewer-local display`.
- `Date-only input → Java LocalDate / SQL date → ISO date string → viewer-locale display with UTC anchoring only to protect the civil day`.
- `Event-local schedule input → event IANA timezone → event-local interpretation`; it is not converted to the planner's current location.
- `Deadline check → LocalDate.now()` currently uses the JVM default zone. The same deadline can consequently be evaluated differently from the viewer's local date or the event's local date.

### Feedback

The commercial-history view displays an audit label, date, time, and timezone abbreviation. It now formats that instant in viewer-local context and includes the viewer's local zone abbreviation. A correct local display does not prove that the instant was recorded at the correct moment. Date-only fields do not show a time or zone because their data has neither.

### Rules

- Persist action instants as UTC instants; do not persist display-formatted strings.
- Preserve calendar dates as date-only values; never apply an instant timezone conversion to them.
- Use the configured event timezone for event-local schedule interpretation.
- Use the browser's current locale/timezone for a viewer's display of instants.
- Browser timezone detection is not physical geolocation. `Intl` follows the browser/OS timezone configuration and cannot establish where a device is physically located.
- Server `Instant.now()` is timezone-independent, but server `LocalDate.now()` depends on the JVM default timezone.

### Permissions

Timezone display requires no additional permission. Existing event authorization controls who can change event data, including its event timezone. No new user profile or location permission is introduced by this correction. The current implementation does not request geolocation.

### Failure Paths

- **Incorrect server clock at action time:** the API will persist the wrong instant, and local formatting will faithfully show that wrong instant. Current host, JVM, and database clocks agree; the clock at the historical action time is not observable from the current record.
- **Wrong or stale saved action instant:** changing the display zone cannot repair it; historical data must not be replaced with the current time by guesswork.
- **Device/browser timezone differs from physical location:** the display follows the configured browser timezone; the app cannot detect physical location without a permissioned location source or explicit user setting.
- **Missing event timezone:** event-local schedule interpretation remains unresolved; it must not be guessed from the viewer's zone.
- **Server/JVM zone differs from event/viewer zone:** backend deadline status may diverge because several code paths use `LocalDate.now()` without an explicit zone.
- **Server-rendered locale differs from browser locale:** date strings may initially differ during Next.js rendering/hydration; runtime behavior was not verified in this review.

### Exit

After a successful action, the persisted instant remains an audit fact and is shown in the viewer's timezone. Navigating away does not alter it. Historical commercial entries remain on October 17 unless the persisted source data is corrected with reliable evidence. An event timezone change affects future event-local interpretation, not the viewer's display zone or the underlying instant.

## 4. State Transition Map

```text
Action event
  -> backend obtains Instant
  -> timestamptz persistence (UTC instant)
  -> ISO timestamp in API
  -> viewer locale/timezone formatting

Event or deadline date
  -> LocalDate / SQL date
  -> ISO YYYY-MM-DD in API
  -> viewer locale formatting without a day shift

Event schedule
  -> event's configured IANA timezone
  -> event-local date/time interpretation

Deadline evaluation (current gap)
  -> LocalDate.now() in JVM default zone
  -> overdue/eligible state
```

## 5. Workflow Map

```text
Planner / supplier / client action
  -> API command
  -> service writes an Instant
  -> database stores an absolute instant
  -> API serializes timestamp
  -> UI displays it in the current browser timezone

Event date / deadline
  -> UI sends ISO date
  -> API stores LocalDate
  -> UI displays the same calendar day in viewer locale
  -> event-related business rules evaluate against event-local today [remaining server work]
```

## 6. Gap Analysis

| ID   | Category                    | Problem                                                                                                                         | Evidence                                                                                                                                                                                                               | Impact                                                                                                                                                                     |
| ---- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 | Inconsistent (corrected)    | Commercial action instants were formatted with the event's `Europe/London` timezone, producing a BST label for a Lagos viewer.  | `service-workspace-view.tsx` previously passed the event timezone to its formatter; the commercial records are backed by `award_approved_at` and `responded_at`. It now uses shared viewer-local formatting.           | The time label could identify the wrong viewer context. For this date both zones happen to have the same UTC offset, so this alone did not cause the October 17 date.      |
| T-02 | Inconsistent (corrected)    | Multiple date-only paths used `new Date(dateString)` or noon workarounds and/or hard-coded locales.                             | Shared helpers in `client/packages/ui/src/lib/utils.ts`; migrated paths include the event portfolio, coordination dates, supplier/client portals, event summary, and RFP display.                                      | A date can shift by a day in some timezones or use a locale unrelated to the viewer.                                                                                       |
| T-03 | Inconsistent                | Event-scoped backend deadline checks use `LocalDate.now()` rather than an explicit event timezone.                              | `ProcurementService`, `ControlCentreService`, `DeliveryPackageCommandService`, `PackageDeliveryService`, related response DTOs, and `PlanningIssueDeadlineNotificationJob`.                                            | Backend status/eligibility can depend on server configuration and differ near midnight from the relevant event calendar.                                                   |
| T-04 | Fragile                     | `ClockConfiguration` exposes a UTC `Clock`, but many services call static `Instant.now()` and `LocalDate.now()` instead.        | `ClockConfiguration.java` versus the `Instant.now()` / `LocalDate.now()` call sites listed above.                                                                                                                      | Time behavior is less explicit and harder to control consistently; `LocalDate.now()` remains tied to the JVM default zone. UTC instant capture itself is not zone-shifted. |
| T-05 | Ambiguous                   | No persisted viewer locale/timezone preference exists; the app relies on the browser/OS default.                                | User model/profile response has no timezone or locale; display helpers use `Intl` defaults.                                                                                                                            | This follows the configured device timezone, but cannot guarantee physical location when the device is configured differently.                                             |
| T-06 | Fragile                     | Next.js can render client components on the server, where `Intl` may use the server's locale/timezone before browser hydration. | Date formatting is performed during component render; no timezone bootstrap/cookie or client-only time component was found.                                                                                            | First-render text may differ across environments. This remains runtime-unverified.                                                                                         |
| T-07 | Ambiguous                   | The historical action time cannot be compared with the actual user click time from current state alone.                         | Database records: award approval `2026-10-17 21:01:07.198374+00`; Aster `20:07:02.039801+00`; Brightline `20:17:13.762454+00`. Current host/JVM time is Oct 18 Africa/Lagos and PostgreSQL is the same instant in UTC. | If the action happened on Oct 18, its source instant needs investigation. Display changes must not fabricate a new action time.                                            |
| T-08 | Leaky (documented boundary) | A viewer's browser timezone and an event's timezone represent different things but were used interchangeably in UI logic.       | ADR-006 plus `Event.timezone` and the commercial timestamp formatter.                                                                                                                                                  | Automatically substituting the viewer zone into event schedules or deadlines could move event commitments to the wrong calendar day.                                       |

## 7. Corrected Behavioral Model

### Purpose

Preserve the exact instant an action occurred, preserve the date a user entered, and display both in the right context without conflating viewer location and event location.

### Actors

- **Human viewers:** browser/OS supplies current locale and timezone for presentation.
- **API services:** capture UTC instants and enforce event rules using explicit event context.
- **Database:** remains the source of persisted instants and calendar dates.
- **Event owners:** select the timezone where the event schedule is governed.

### Entry

All existing UI/API entry points remain. On browser display, use the current browser locale/timezone. Event timezone continues to come from the event record. No geolocation prompt or implicit location lookup is added.

### Journey

1. Record an action as a UTC `Instant`.
2. Return a timezone-bearing ISO timestamp.
3. Render the instant in the current viewer's browser timezone and locale; show the zone label for audit history where useful.
4. Store/transport a calendar-only date as `LocalDate` / `YYYY-MM-DD` and render the same day without shifting it.
5. Interpret event-local schedule times and event deadline rules in the event's configured IANA timezone.
6. If the event timezone is missing, state that event-local time is not set; do not silently substitute the viewer's zone.

### Actions

- Keep create/approve/respond actions recording the current instant; never infer an action date from the current display string.
- Keep event timezone edits under existing event permissions.
- Format the commercial-history action source in viewer context; preserve the event zone for event-local schedule context.
- Evaluate event-scoped date deadlines against the event timezone, not the backend host's default zone. Treat system-wide jobs as event-aware when they process records from multiple events.

### States

- `Instant` stays UTC-backed from API to database.
- `CalendarDate` stays timezone-free.
- `ViewerContext` is derived from browser locale/timezone at display time.
- `EventTimeContext` is the event's configured IANA zone.
- `EventTimeContextMissing` remains explicit and does not masquerade as viewer context.

### Transitions

- `Action -> capture instant -> persist -> return ISO -> viewer-local display`.
- `Date entry -> validate ISO date -> persist LocalDate -> return ISO date -> same-day locale display`.
- `Event deadline -> load event timezone -> compare against that event's local date -> show matching backend/UI state`.
- If the event timezone cannot be resolved, reject or mark the event-local operation unresolved rather than guessing.

### Feedback

Audit history names the viewer-local timezone abbreviation, and maintains the original timestamp. Date-only labels omit clock/timezone values. When a timestamp and a business effective date differ, explain both rather than presenting one as the other.

### Rules

- UTC instants are absolute; timezone conversion happens at display boundaries.
- Date-only values are never timezone-converted.
- Viewer timezone comes from browser/OS `Intl` context; physical geolocation requires a separate explicit decision and permission.
- Event deadlines and schedules use the event IANA timezone as established by ADR-006.
- Backend `today` calculations must have an explicit `Clock` and an explicit event zone where event-scoped.
- No historical timestamp is changed without evidence of a source-clock or data-entry error.

### Permissions

Timezone rendering is read-only and needs no added capability. Existing event edit/approval policies govern changes to the event timezone. No location access is requested. Backend changes must preserve current tenant and event authorization checks.

### Failure Paths

- Invalid stored instant: show a clear unavailable/invalid-time fallback; never fabricate `now`.
- Invalid or missing event timezone: keep event-local values unresolved and identify the missing setting.
- Browser timezone differs from physical location: follow browser setting and make that limitation clear; a separate location feature would require explicit consent.
- Server clock skew: stop claiming a record time is reliable; repair clock synchronization and keep the original captured value for audit.
- Hydration mismatch: use a client-aware display path or a consistent timezone bootstrap before claiming first-paint local rendering.

### Exit

The user leaves with an accurate historical instant rendered for their current browser settings, or a clear indication that the event zone/source time is unresolved. Existing persisted history remains intact. Changing viewer timezone changes only presentation; changing event timezone changes only event-local interpretation.

## 8. Permission Matrix

| Capability                     | Actor                              | Allowed | Conditions                                                                                                        |
| ------------------------------ | ---------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------- |
| View action timestamps         | Authorized planner/client/supplier | Yes     | Existing resource access policy applies.                                                                          |
| Set or change event timezone   | Authorized event editor            | Yes     | Existing event authorization and server validation apply.                                                         |
| Change viewer display timezone | Viewer/device settings             | Yes     | Browser/OS provides it; there is no app profile preference today.                                                 |
| Read physical device location  | Eventorch                          | No      | Not implemented; would require a separate consented feature.                                                      |
| Create action timestamps       | API service                        | Yes     | Records `Instant`; authorization for the underlying action remains enforced by existing service/controller paths. |

## 9. Failure Matrix

| Failure                                          | Resulting State                                    | User Feedback                                          | Recovery                                                                               |
| ------------------------------------------------ | -------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Wrong device timezone configured                 | Correct instant, unexpected local rendering        | Timezone abbreviation exposes the configured zone      | Correct device/browser timezone or adopt an explicit app preference if later approved. |
| API host clock was wrong when action occurred    | Persisted instant is wrong                         | UI still renders the saved instant faithfully          | Verify logs/clock evidence; correct source data only with reliable audit evidence.     |
| Historical timestamp is from a prior day         | Historical record remains prior day                | Viewer-local timestamp and zone are shown              | No recovery needed if the action occurred then; do not replace with current time.      |
| Event timezone missing/invalid                   | Event-local schedule/deadline cannot be resolved   | Surface missing timezone where the feature requires it | Authorized planner selects a valid event zone.                                         |
| Backend uses JVM day instead of event day        | UI/API deadline state can disagree near midnight   | Current feedback can be inconsistent                   | Complete the event-zone `Clock` migration in the implementation plan.                  |
| Server/browser locale or zone differs during SSR | First render may differ from hydrated browser text | Not currently guaranteed                               | Use client-aware formatting or a consistent timezone bootstrap; verify manually.       |

## 10. Implementation Plan

1. **Behavioral correctness.** Adopt the corrected split: viewer-local presentation for instants; stable civil dates for `LocalDate`; event-local semantics for event schedules and deadlines. Affected: all planner/client/supplier surfaces and API rules. Dependency: ADR-006. Risk: changing deadline semantics can affect eligibility near midnight. Order: first.
2. **State model.** Keep `Instant`, `LocalDate`, `ViewerContext`, and `EventTimeContext` distinct; do not add one ambiguous generic date type. Affected: UI utilities, API DTOs, and timezone documentation. Risk: callers may still pass date-only values to instant helpers. Order: alongside API review.
3. **Business rules.** Replace JVM-default `LocalDate.now()` in event-bound checks with an explicit injected `Clock` evaluated in each record's event timezone; make multi-event notification jobs compute per-event local dates. Affected: `ProcurementService`, `ControlCentreService`, `DeliveryPackageCommandService`, `PackageDeliveryService`, planning deadline job, and response DTO mapping. Dependency: repository lookup of owning event and existing event timezone. Risk: behavior changes around date boundaries. Order: after contract agreement.
4. **Permissions.** Preserve existing event authorization for timezone changes. Do not request geolocation or introduce viewer profile settings unless product explicitly chooses them. Affected: event setup/edit only if product policy changes. Risk: low under current scope. Order: no change required now.
5. **API/backend.** Inject the configured `Clock` rather than calling static time APIs, and ensure all action timestamps remain ISO instants while date fields remain ISO dates. Affected: server services and DTOs. Dependency: item 3. Risk: wide constructor changes but no data migration. Order: after business-rule definition.
6. **UI.** Shared helpers now cover the commercial history, common event dates, planner coordination dates, supplier/client portals, and generated RFP dates. Finish remaining hard-coded date formatting and use a hydration-safe local-time renderer where first paint must match the browser. Affected: `client/packages/ui`, `client/apps/eventorch-app`, `client/apps/vendor`, `client/packages/public-portals`, and `tool-venue-rfp`. Risk: SSR mismatch and formatting regressions. Order: current helper migration is done; remaining pass next.
7. **Feedback/errors.** Keep a timezone abbreviation on audit timestamps; show missing event timezone where event-local time is required; never use a toast or fallback that implies current time when a stored instant is missing. Affected: time-bearing records and event setup. Risk: copy/space changes only. Order: with UI finish.
8. **Cleanup/refactoring.** Consolidate remaining `new Date(dateOnly)` and hard-coded locale paths; remove duplicate parsing and clarify the unused countdown component, which currently counts down to midnight UTC despite accepting only a date. Affected: UI date utilities, setup mapper, and `CountdownTimer`. Risk: low, but component is currently unused. Order: after paths are catalogued.

## 11. Verification Boundary

Repository and source inspection, current host/JVM clock inspection, and read-only database inspection were performed. Current machine time was `2026-10-18 09:18:38 Africa/Lagos`; PostgreSQL reported `2026-10-18 08:18:38 UTC`; Java reported `user.timezone=Africa/Lagos`. The same instant is represented in all three contexts. The Northwind event is `Europe/London`; its persisted award approval is `2026-10-17 21:01:07.198374+00`, and supplier responses are also persisted on October 17 UTC.

No automated tests, manual tests, or browser validation were performed because the subsystem-review guidance assigns manual testing to the developer. Runtime rendering, hydration behavior, and the time the actions actually occurred remain unverified. Static type checks and whitespace checks are reported separately in the implementation completion summary.

## 12. Open Questions

- Were the award and supplier-response actions actually performed on October 17, or on October 18? Current persisted values prove what the application stored, but current clocks cannot establish their correctness at the historical click time.
- “Place the app is used from” is implemented as the browser/OS timezone (`Africa/Lagos` in this environment). If physical GPS location should override that setting, that is a separate product decision requiring explicit consent; this correction does not infer physical location.
- Should event deadline eligibility use the event's timezone or the acting planner's timezone? The existing event timezone model and ADR-006 support event-local semantics; changing that would be a product policy change, not a display-formatting fix.
