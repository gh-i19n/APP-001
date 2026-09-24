# Vendor product design: event delivery workspace

For registered supplier discovery, account setup, and the cross-event quote inbox, see [Supplier network and workspace](supplier-network-workspace.md). This document continues to describe the separate event delivery journey; its earlier registration and directory assumptions have been superseded for sourcing.

**Status:** Exploratory product direction; not user-validated.

## Design brief

Build the supplier-facing part of Eventorch around the work a selected supplier must perform for a corporate event. A vendor should be able to understand an awarded service, stay aligned with its schedule and requirements, raise a problem, and submit evidence of delivery from a phone without installing an app or learning the planner's full workspace.

**Selected first slice:** an awarded supplier's delivery journey. Quote invitations remain supported by the existing experience, but are not the organizing center of the product design.

**Primary user:** a named supplier contact responsible for the contracted service. A crew lead may need the same event-specific information on site. These are job distinctions, not proposed account-role enums.

**Reported context:** the user says vendors are usually mobile. The specific device mix, connectivity, supplier types, and frequency of Eventorch use have not been researched.

## Evidence and decision ledger

| Statement | Status | Evidence/source | Design consequence |
| --- | --- | --- | --- |
| Eventorch has a separate Next.js vendor app and shared public portal package. | Observed | `client/apps/vendor`; `client/packages/public-portals` | Keep the supplier-facing boundary; do not put vendor work inside planner navigation. |
| The planner's current RFP shortlist has external discovery and an organization vendor directory. | Observed | `shortlist-rfp-vendor-dialog.tsx` | Keep the three origins distinguishable, but let them converge on one contact-and-invite flow. |
| External discovery data includes phone but no email. The shortlist action saves the listing as an organization-owned provider and copies its phone, but the result row does not display that phone. | Observed | `types/vendor-discovery.ts`; `shortlist-rfp-vendor-dialog.tsx`; `Provider.java` | Show the available public phone and source; treat a listing with a usable phone as contactable by phone, but do not imply email is available. |
| In-house provider email and phone are optional, and the current list is tenant-scoped. | Observed | `CreateProviderRequest.java`; `Provider.java`; `ProviderController.java` | Allow incomplete saved records, but show a clear “Contact needed” state before sending an invitation. |
| Vendor portal access currently resolves an organization provider and issues an event/provider-scoped token. | Observed | `ExternalPortalAccessService.java` | The proposed contact-level event invitation will need a deliberate identity/access design; company record creation and portal access are separate steps. |
| The default invitation gateway is a development logging adapter; it logs the invitation instead of delivering it to the supplier. | Observed | `LoggingMessagingGateway.java`; `MessagingGateway.java` | A production design must distinguish “invitation prepared”, “sent”, and “delivered”; do not show “sent” without a real delivery adapter and provider confirmation. |
| A global supplier directory with KYB/KYC profiles is part of the requested future model. | Reported | User statement; no global registry or KYB/KYC path found in inspected code | Treat it as a distinct opt-in network capability; do not make it a prerequisite for event participation. |
| The backend vendor projection includes awarded services, commercial position, invoices, target delivery dates, and package deliverables. | Observed | `modules/invitation/application/VendorPortalService.java` | Reuse event-scoped supplier data rather than inventing a parallel supplier record. |
| Before the supplier-work slice, the shared portal displayed quote requests but not the awarded-service information already returned by the backend. | Observed | `views/vendor-portal.tsx`; `types/vendor-portal.ts`; backend service above | Keep quote requests and awarded delivery work distinct, but show both within the supplier's event workspace. |
| Vendors often use phones to respond or coordinate. | Reported | User statement | Make essential reading and actions work at narrow widths and touch input; validate the actual contexts with suppliers. |
| A standalone native app would impose too much adoption effort for many occasional suppliers. | Assumed | Product hypothesis; supplier adoption is a known challenge in supplier portals, per [Gartner's 2025 supplier portal guidance](https://www.gartner.com/en/documents/6740734) | Start with responsive web and direct links; do not require installation. Revisit if repeat-use evidence justifies it. |
| Suppliers should only see their organization's event assignment and related deliverables. | Proposed | Least-scope product boundary aligned with the current provider/event access model | Keep internal event planning, competing offers, and unrelated vendor records out of the vendor view. Confirm data visibility with security and domain owners. |
| The correct link verification and notification channels are unknown. | Unknown | No supplier research or channel preference evidence inspected | Validate email, SMS, and optional WhatsApp preference and access assurance before selecting delivery policy. |

## Product position

Eventorch Vendor is a **mobile-friendly event delivery workspace**, not a vendor marketplace and not a second general-purpose project management system. It links an event planning team to the supplier's real service commitment and creates a shared place to see what was agreed, what is due, what was submitted, and what needs attention.

The product should lower the effort for suppliers while improving the planning team's visibility. Each surface should answer: **What service is this? What do I need to do next? By when? Who can help?**

Supplier registration is optional for an individual event invitation. A planner needs a supplier record and a real contact route to start outreach; the supplier needs a low-friction, event-scoped way to respond and deliver. Those are different needs and should not be coupled to full platform onboarding.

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

## Planner journey: source, contact, and invite a supplier

The planner should experience one supplier workflow with three source origins. Source affects what Eventorch knows and how it can reach the supplier; it should not create three unrelated procurement workflows.

### Keep three facts separate

Store and show these independently:

1. **Supplier source/provenance:** external listing, this planning organization's supplier list, or Eventorch network profile.
2. **Contact readiness:** no route; phone/website/email supplied; contact verified or confirmed by the supplier. Do not infer email from a public listing or call planner-entered details verified.
3. **Event participation/access:** lead saved; event invitation sent; supplier responded; awarded service active; delivery underway; closed. Portal access is scoped to the invited event relationship.

KYB/KYC status is a separate trust signal, not a contact method or portal permission. Show only a relevant verification outcome and freshness to planners who need it. Do not expose raw identity documents, personal identifiers, or verification artifacts as ordinary supplier profile fields. The exact verification policy is outside this design and needs privacy/security and product-owner decisions.

### One “Add supplier” flow

Use a single planner entry point with three clearly labeled sources:

- **Search external businesses** — discovery listing, with its source and available public contact route. “Save to suppliers” creates a lead; if only a phone or website is available, the record remains “Contact needed” until the planner confirms or adds a route.
- **Our suppliers** — organization-owned known supplier records. Show saved contacts and whether email/phone is present; offer “Add contact” inline when missing. A saved company does not imply an invited person or an active portal account.
- **Eventorch network** — only if/when a real cross-organization supplier directory exists. Show the public business profile and relevant verification status, then let the planner select a specific supplier contact for this event. Avoid representing the current tenant-local provider directory as a platform-wide registry.

After selecting a source, all three paths converge:

```text
Find or select supplier
        ↓
Match existing supplier? ── yes → use existing record / confirm match
        │ no
        ↓
Save a supplier lead or profile with its source
        ↓
Is there a usable contact route?
   no → keep as “Contact needed”; add details or record outreach outside Eventorch
   yes
        ↓
Choose the named event contact and a usable channel
        ↓
Review what the supplier will see → send event-scoped invitation
        ↓
Supplier responds through the mobile web portal; full registration remains optional
```

If the same business may already exist, show a possible match and let the planner confirm it; do not silently merge fuzzy name matches. Preserve discovery provenance when a result is converted into a saved supplier record.

### First-contact step: invite supplier to quote

**Proposed product decision:** the first supplier invitation is a request to quote for one service requirement, not a delivery-workspace invitation. The supplier must understand the opportunity and be able to respond before Eventorch marks them appointed. Awarded delivery access remains a later, separate step.

**Planner entry:** after adding suppliers to the RFP shortlist, the planner selects **Invite to quote** for a supplier. This opens a focused review-and-send step in the service workspace. The action is available only when the RFP has been issued and the supplier has a usable contact route. Shortlisting alone does not send anything.

**Review-and-send content:**

- Supplier business name and recipient destination. A named contact is preferable; until named-contact records exist, the planner confirms the supplier email or phone for this invitation.
- Service requested, concise scope, event date, venue/location, quote deadline with timezone, and planner-selected files or instructions already attached to the RFP.
- The delivery channel is explicit. Send only through a configured channel that returns an actual provider response. A public phone number is not proof of WhatsApp availability or consent to automated messaging.
- A readable message preview with Eventorch identity, event/service context, a revocable invitation link, what response is requested, and how to contact the planner. Do not expose other suppliers or confidential event material.
- Final action: **Send quote request**. If the organization uses a planner-operated channel, label the action **Copy invitation link** and leave delivery state as not sent until evidence exists.

**Supplier mobile landing:** the link opens a mobile web page for this specific request. It shows who invited them, the requesting organization, event/service, scope, date/location, deadline, and planner contact. The supplier can **Interested — prepare a quote**, **Decline**, or **Ask the planner**. Interest opens a short, event-scoped response form for the requested quote information and optional note/file; no organization registration is required. A later award creates or activates the separate delivery workspace.

**Invitation states and recovery:**

| State | Planner sees | Supplier sees / next action |
| --- | --- | --- |
| Not sent | “Not invited”; edit recipient/details or send | No access |
| Sending | “Sending…”; duplicate action prevented | No claim of access until link is live |
| Sent | Channel, destination, timestamp, expiry, and “Invitation sent”; resend or revoke | Quote request opens |
| Delivery failed | “Could not send”; request and inputs retained; correct destination or retry | No valid invitation is implied |
| Opened | “Opened” only when link access is observed | Review the request |
| Interested / declined / question received | Response and timestamp; planner owns follow-up | Submit quote or contact planner |
| Expired / revoked | Explicit state; issue replacement link and invalidate the old one | Explain expiry/revocation and show planner contact |

**Access and data rules:** an invitation is tied to one supplier, one event, and one service request; it is time-limited and individually revocable, and cannot expose another supplier's participation or quote. Link possession may show the request, but quote submission or commercial changes should require a verified contact step (email/phone code or an existing authenticated account). The verification method and quote fields remain product/security decisions; do not treat a bearer link as verified identity.

**Implementation boundary:** the older `ProviderInvitation` path remains tied to service requirements and a logging-only messaging adapter. The package-centred RFP flow now has its own per-candidate email invitation, server-derived event/RFP content, hashed expiring link, and mobile quote/decline page. It uses the shared Resend email port when configured; local no-op email configuration returns a delivery-unavailable error and does not mark the supplier invited. Phone/SMS/WhatsApp delivery and a supplier question thread are not part of this first implementation slice.

### What the planner sees

| Supplier state | Planner-facing wording/action |
| --- | --- |
| External result has a public phone, no email | Show the phone with its source and “Call supplier”; “Save lead” retains it. Offer a portal invite by phone only when a real, supported messaging channel is configured. Do not offer “Send email”. |
| External result has no usable contact route | “Contact details unavailable”; allow “Save lead” and keep the planner's current RFP context. No invitation action is shown until a route is added. |
| Supplier record has no contact method | “Contact needed”; “Add email or phone”. Keep it searchable, but do not claim an invitation was sent. |
| Contact supplied by planner, not confirmed by supplier | “Contact added by your team”; permit outreach through that route, but do not show a verified badge. |
| Supplier already has an Eventorch profile | “Eventorch supplier”; select a named contact and reuse the profile's allowed business contact channel. No re-registration. |
| Invitation sent to a named contact | Show the exact channel and recipient; distinguish queued/sent/delivered/failed based on evidence the channel returns. Provide retry, correct-contact, and revoke/reissue recovery. |
| Supplier responds without a full account | “Responded” and then the normal quote/engagement state. The event-scoped supplier workspace is enough for this event. |

**Proposed channel rule:** email is not a prerequisite for supplier identity or portal use. Use the channel the named contact can actually receive: public business phone for a planner-placed call, or a supported messaging/email route for a portal link. Keep the action explicit (“Call supplier”, “Send portal link by SMS”, “Email invitation”) and record which route was used. A phone number in a third-party listing is a public business contact, not proof that the supplier opted into automated messaging. The interface should only offer automated send through a real configured channel. The current default gateway is logging-only, so it must never report successful delivery. If no usable route exists, retain the lead and say what contact detail is needed; do not fabricate or infer an email address.

### Registration and verification ladder

- **Event participation:** no full vendor organization registration required. A named contact uses a scoped invitation to review the event request or service and take permitted actions. A supplier may use an existing account if they already have one, but event access must not depend on completing KYB/KYC first.
- **Repeat supplier use:** after a successful event interaction, offer the supplier the option to claim/manage a reusable business profile and invite colleagues. Do not interrupt the current task with this upgrade prompt.
- **Business verification:** request KYB only when a defined product capability or customer policy needs it (for example, access to a verified-only network or a later commercial control). Keep the business verification result separate from the event portal access state. Eventorch can still work with a planner-added lead without claiming that business has been verified.
- **Individual identity checks:** do not require planner-visible KYC for routine supplier coordination unless a specific, approved risk or policy requires it. If needed, keep evidence restricted to authorized verification operations and expose only the outcome required for the planner's decision.

This sequence avoids forcing every caterer, AV crew, photographer, venue contact, or one-time specialist to become a platform account holder before they can participate, while still allowing a supplier network and reusable profiles to grow over time.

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

Use one simple vendor home per invited supplier/event relationship. The supplier app uses the shared Eventorch sidebar and top-bar components, with only the supplier's real event destinations. Keep the navigation smaller than the planner workspace and avoid decorative metrics.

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

Connect the quote outcome to an awarded-work invitation, then close the **planner requests a change → supplier sees the reason → supplier resubmits** loop. The present API projection does not provide the planner's change instructions or planner contact details to this screen. Evidence is currently a link or written note; file and photo upload are not supported here. Validate the completed journey with suppliers before broadening the portal or introducing a native app.

## Planner-side implementation note

The RFP shortlist distinguishes **External search** from **Our suppliers** and filters the saved supplier directory to the provider category mapped from the current service requirement. External results expose their public contact details and provenance; planners can add or correct contact routes while saving. Existing supplier records can have missing email or phone added through the provider update API.

Issuing an RFP now opens it for sourcing without implying that any supplier has been contacted. The planner can invite each shortlisted supplier individually, review the RFP scope, confirm/correct the recipient email, and send a quote request. A successful email send records that candidate as invited; the supplier receives a unique, expiring link to a mobile page where they can submit a quote or decline. The API does not expose the raw link token in planner data; only its hash is stored on the candidate. With local no-op email delivery, the send action fails visibly and the supplier remains not invited. The flow currently supports email only; the cross-organization Eventorch network, phone/SMS/WhatsApp delivery, named-contact records, KYB/KYC, and planner question thread remain outside this slice.

## Supplier work-screen implementation note

The event-scoped supplier workspace now renders the awarded services and their assigned deliverables. It puts the next due handover first, shows the planner's acceptance criteria and the supplier's current status, and lets the supplier send a link, a note, or both for review. Submission uses the existing supplier handover action and refreshes from the server before showing the new status. Recoverable send errors keep the entered note and link on screen.

This is a partial delivery loop. The current supplier view does not receive planner change instructions or planner contact details, and evidence files/photos cannot be uploaded. The quote-response link and awarded-work link are separate; automatically guiding a selected supplier from one to the other remains to be designed and connected. No supplier usability session or authenticated browser walkthrough has been completed.
