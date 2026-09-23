# Vendor product design: event delivery workspace

**Status:** Exploratory product direction; not user-validated and not an approved SDLC gate artifact.

## Design brief

Build the supplier-facing part of Eventorch around the work a selected supplier must perform for a corporate event. A vendor should be able to understand an awarded service, stay aligned with its schedule and requirements, raise a problem, and submit evidence of delivery from a phone without installing an app or learning the planner's full workspace.

**Selected first slice:** an awarded supplier's delivery journey. Quote invitations remain supported by the existing experience, but are not the organizing center of the product design.

**Primary user:** a named supplier contact responsible for the contracted service. A crew lead may need the same event-specific information on site. These are job distinctions, not proposed account-role enums.

**Reported context:** the user says vendors are usually mobile. The specific device mix, connectivity, supplier types, and frequency of Eventorch use have not been researched.

## Evidence and decision ledger

| Statement | Status | Evidence/source | Design consequence |
| --- | --- | --- | --- |
| Eventorch has a separate Next.js vendor app and shared public portal package. | Observed | `client/apps/vendor`; `client/packages/public-portals` | Keep the supplier-facing boundary; do not put vendor work inside planner navigation. |
| The backend vendor projection includes awarded services, commercial position, invoices, target delivery dates, and package deliverables. | Observed | `modules/invitation/application/VendorPortalService.java` | Reuse event-scoped supplier data rather than inventing a parallel supplier record. |
| The current shared portal view and its `VendorPortalView` type center on quote requests; the frontend does not render the backend's awarded-service projection. | Observed | `views/vendor-portal.tsx`; `types/vendor-portal.ts`; backend service above | First design slice closes the post-award visibility and action gap. Verify the API contract before implementation. |
| Vendors often use phones to respond or coordinate. | Reported | User statement | Make essential reading and actions work at narrow widths and touch input; validate the actual contexts with suppliers. |
| A standalone native app would impose too much adoption effort for many occasional suppliers. | Assumed | Product hypothesis; supplier adoption is a known challenge in supplier portals, per [Gartner's 2025 supplier portal guidance](https://www.gartner.com/en/documents/6740734) | Start with responsive web and direct links; do not require installation. Revisit if repeat-use evidence justifies it. |
| Suppliers should only see their organization's event assignment and related deliverables. | Proposed | Least-scope product boundary aligned with the current provider/event access model | Keep internal event planning, competing offers, and unrelated vendor records out of the vendor view. Confirm data visibility with security and domain owners. |
| The correct link verification and notification channels are unknown. | Unknown | No supplier research or channel preference evidence inspected | Validate email, SMS, and optional WhatsApp preference and access assurance before selecting delivery policy. |

## Product position

Eventorch Vendor is a **mobile-friendly event delivery workspace**, not a vendor marketplace and not a second general-purpose project management system. It links an event planning team to the supplier's real service commitment and creates a shared place to see what was agreed, what is due, what was submitted, and what needs attention.

The product should lower the effort for suppliers while improving the planning team's visibility. Each surface should answer: **What service is this? What do I need to do next? By when? Who can help?**

## Core model and ownership

| Object | Purpose and owner | Vendor-facing boundary |
| --- | --- | --- |
| Supplier organization | External company or individual provider; maintained by Eventorch's provider relationship | Supplier sees only its own organization/contact information. |
| Supplier contact | A person acting for the supplier; planner invites the relevant contact | Contact access must be individually revocable. Shared passwords are not the model. |
| Service engagement | The supplier relationship for a service in one event/package; planner owns the commercial record | Supplier sees only the engagement(s) granted to its provider identity. |
| Deliverable | A package outcome with acceptance criteria and due date; planner owns its definition and acceptance | Supplier can review it and submit evidence or a clarification; it cannot mark its own submission accepted. |
| Submission/evidence | A vendor handoff attached to a deliverable; supplier authors it, planner reviews it | Preserve submitted time, author, note/evidence, and review outcome. |

**Proposed invariants**

- Access is scoped to the supplier's event relationship and expires or can be revoked by an authorized planner.
- A supplier cannot see another supplier's quote, commercial position, files, messages, or assignments.
- A vendor submission is distinct from planner acceptance. Revisions retain a visible outcome and next owner.
- Material changes to scope, dates, or commercial commitment are explicit changes for planner review, not silent edits to the accepted record.
- The Eventorch record is authoritative for assignment state, submitted evidence, and acceptance. Notifications are pointers to that record.

## Primary journey: deliver an awarded service

**Trigger:** the planning team awards or activates a service engagement and invites a named supplier contact.

| Step | Vendor intent | Product response | Next owner / recovery |
| --- | --- | --- | --- |
| 1. Open invitation | Understand why they were contacted and what event/service it concerns | A direct mobile web link opens the relevant engagement with event name/date, service, planner contact, and a clear sign-in/verification state | If link is expired or revoked, explain this and show the event planner's contact; never silently show an empty workspace. |
| 2. Review commitment | Check scope, delivery date/time, location, agreed commercial summary, and required deliverables | Show the accepted service summary first; longer terms and supporting files are secondary detail | If something is wrong, offer “Ask the planner” or “Report a change needed”; preserve the current commitment. |
| 3. Prepare delivery | Know the next due item and what counts as acceptable evidence | Present deliverables in due-date order, with acceptance criteria and owner/contact | If a date, dependency, or instruction is missing, raise a question on that specific service/deliverable. |
| 4. Submit work | Hand over evidence or report completion | Attach a photo/file or note to one deliverable; show submission status only after server confirmation | On validation/network failure, retain entered text and identify unsent files; clearly say the submission did not complete. Retry must not create duplicate submissions. |
| 5. Close the loop | Know whether the handoff was accepted or needs revision | Show planner review, any requested changes, and the next action/owner | Supplier can respond with revised evidence; planner remains the acceptance authority. |

**Out-of-scope for this slice:** creating an event, browsing for work, bidding/quote comparison, payment processing, full crew scheduling, and running the internal event plan. Existing quote requests can remain available as a separate section/entry path.

## Information architecture

Use one simple vendor home per invited supplier/event relationship; do not add a planner-style sidebar or a metric dashboard.

1. **Needs your action** — the one or few deliverables, questions, or confirmations the vendor can act on now, ordered by due date and consequence.
2. **Service summary** — event, service scope, date/time with timezone, venue/address, planner contact, agreed commercial summary when authorized, and relevant files.
3. **Upcoming** — due deliverables with acceptance criteria and next due date.
4. **Submitted and reviewed** — evidence and planner decisions, including requested changes.
5. **Completed** — quiet history, available on demand.

The initial linked engagement should open directly, while a return link may show the supplier's event work list if the access scope includes more than one active engagement. Avoid generic “dashboard” language.

## Screen contracts

| Surface | Question answered | Main content | Actions and consequences | Important states |
| --- | --- | --- | --- | --- |
| Secure entry / invitation | “Is this for me, and what is being requested?” | Event and supplier identity, service name, deadline, planner contact, access confirmation | Verify/continue to the scoped work; expired/revoked links route to planner support | Loading; expired/revoked; wrong contact; no active engagement; read-only/closed. |
| Vendor work | “What needs my attention?” | Action list first, service summary, next due work, recent planner decision | Open the specific service/deliverable; contact planner | First active assignment; no action due; multiple engagements; stale data; unavailable service. |
| Service detail | “What did we agree, and what will I deliver?” | Scope, event schedule/location, timezone, contacts, authorized commercial summary, deliverables and criteria | Ask a question; report a change; open a deliverable | Missing detail; changed schedule; withdrawn/closed engagement; access removed. |
| Deliverable handoff | “What evidence do you need from me?” | Deliverable name, due date, acceptance criteria, existing submission and review feedback | Add note/file/photo and submit; revise if requested | Draft; upload progress; validation error; upload failure; submitted; accepted; revision requested; already submitted concurrently. |

## Mobile and interaction direction

- Responsive web is the default. At 320–430px, use a single column, readable content width, explicit labels, and full-width primary actions. No essential vendor action depends on hover, drag, or a wide table.
- Put the current service and next action before long history. Keep event date, time, and timezone together. Make venue address and planner contact directly usable on a phone.
- Use device file/photo selection for evidence. Explain accepted file types and size before upload once technical limits are agreed; show upload progress and allow correction before final submission.
- Primary labels state outcomes: “Submit evidence”, “Ask the planner”, “Report a change”. Avoid vague “Continue” or “Done”.
- The primary action belongs to the active task; do not pin the same generic CTA to every page. Keep destructive/withdrawal actions secondary and confirm consequences.
- Meet the repository's established tokens and component rules in [DESIGN.md](../../DESIGN.md): Geist typography, neutral action, semantic status color, registry icons, flat bordered surfaces, visible focus, reduced motion, and no text below the specified metadata floor.
- Show dates in an unambiguous form and always identify the event timezone. Preserve a typed note in the current session after recoverable validation/network errors, but do not imply offline submission or durable upload before server confirmation.

## Access and trust proposals

These need security/privacy review before implementation:

- Invitation entry is event- and provider-scoped, revocable, and time-bounded. Do not place sensitive supplier or event details in notification previews.
- Consider a low-friction link for initial context, then verify the invited contact before submitting commercial changes or evidence. Whether this is email OTP, phone OTP, or account sign-in remains open.
- A supplier contact should see the minimum data needed to perform the service. Financial data, client material, and other vendor information require explicit product and authorization decisions; omit by default.
- Provide a visible planner contact and a clear route when the contact is wrong, the person changed, or the assignment is no longer active.

## Visual direction

**Character:** practical, trustworthy, field-ready. The vendor should feel that this is a focused work surface for a real event, not a procurement system transplanted onto a phone.

Use Eventorch's neutral, compact system. One event/service heading; one clear due/attention hierarchy; restrained state labels paired with text; one enclosing border for related information rather than nested panels. Reserve status colors for actual states. Use registry icons only where they help orient or identify an action. No decorative metric cards, generic badge rows, or marketing hero on the task path.

On a phone, order the service screen as: event and service identity → next required action and due date → scope/acceptance details → location and planner contact → supporting files → history. On wider screens, keep a readable main column and let history/supporting detail sit alongside only when it does not compete with the task.

### Representative phone screen (illustrative content)

```text
EVENTORCH                                      Vendor

Annual Leadership Forum                       Example event
Audio and lighting                             Service

NEEDS YOUR ACTION
Submit sound-check evidence                    Due 16 Oct, 14:00 WAT
Show the completed stage and control position.
[ Review and submit ]

SERVICE DETAILS
Load-in        16 Oct, 08:00 WAT
Venue          Example Convention Centre
Planner        Maya Okafor · Call / Email
Scope          PA, stage lighting, microphones

UPCOMING
✓ Equipment arrival confirmed                  Reviewed
○ Sound check evidence                         Due 16 Oct
○ Strike and equipment removal                 Due 16 Oct

LAST UPDATE
Planner requested one wider stage photo · 15 Oct
```

The copy and event are examples only. The first screen gives the vendor event/service identity, current obligation, and one task action. Supporting commitment and site details follow; history stays secondary. On narrow screens the primary action is full-width and all actions remain reachable without a sticky overlay covering content.

## Design acceptance criteria

- A vendor arriving from an invitation can identify the event, awarded service, next required action, due time/timezone, and planner contact without navigating the planner workspace.
- A vendor can open the acceptance criteria, provide a note and supported evidence, and distinguish a draft, upload in progress, submitted handoff, accepted handoff, and requested revision.
- A failed or uncertain submission is never presented as accepted; entered text is retained for recoverable validation/network failures, and a retry cannot silently create a second accepted handoff.
- The vendor cannot accept their own deliverable or edit the planner's accepted scope through the delivery flow.
- Expired, revoked, wrong-contact, closed, and no-longer-assigned states explain the access problem and provide an appropriate planner recovery route without exposing another supplier's information.
- Essential reading and actions work at narrow mobile widths, with keyboard-visible focus and without hover-only controls or color-only status communication.
- Planner review outcomes are visible to the supplier with a clear next action and owner.

## Proposed validation

Observe suppliers who differ in company size and event role completing the journey on their own phones. Include at least one contact handling the commercial relationship and one person who would use the information on site; these are sampling needs, not asserted personas.

Capture:

- Whether the supplier can identify the event, service, next action, deadline, and contact without planner explanation.
- Whether a vendor can submit a representative piece of evidence from a phone and tell whether it actually submitted.
- Where link access, file handling, terminology, or connectivity causes a pause or workaround.
- How often planners still need to chase a vendor or re-enter information after the flow.

Set success targets only after establishing a baseline. No supplier validation has happened as part of this design work.

## Open decisions before a production design baseline

1. **Access assurance:** which vendor actions need contact verification, and what recovery is available if the original contact changes?
2. **Acceptance authority:** which delivered outputs require formal planner acceptance, and how are resubmissions/version history handled?
3. **Communication:** which channels do target suppliers prefer, and do planners need in-product threaded messages or only structured questions and updates?
4. **Field detail:** which event-day facts (arrival window, access instructions, contact, load-in location) are already authoritative and safe to expose to vendors?
5. **Data alignment:** confirm the vendor API/TypeScript contract exposes awarded services and deliverables consistently before designing implementation tickets.

## Next design slice

Prototype the mobile **service detail → submit deliverable → planner review outcome** loop, including expired access, upload failure, and revision requested. Validate that loop with suppliers before broadening the portal or introducing a native app.
