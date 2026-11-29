# Subsystem Review: Event Services and Supplier Sourcing

## 1. Executive Summary

**Recommendation: keep one event navigation entry, Services, and make supplier sourcing part of each service's journey.** Use the page title **Services & suppliers**. Give procurement specialists a Sourcing view of the same register instead of a second Vendors destination.

The subsystem takes a package's service requirement through supplier selection, financial approval, agreement, delivery, and acceptance. Much of this already exists. Both registers lead to the same service workspace, and supplier discovery already has a reusable contextual dialog. This is a consolidation of an existing journey, not a reason to combine service, supplier, RFP, and financial records into one domain object.

The screenshots' nine Services versus one Vendors entry have an implementation explanation: Services includes all sourcing routes; Vendors includes only RFP services. Vendors is a service procurement register, not a supplier directory. Its description implies wider coverage than its query provides. [SERVICES] [VENDORS]

The largest issues extend beyond navigation:

- RFP recommendations remain in the In market register phase rather than Awaiting approval. Awarded RFP services appear Secured before agreement confirmation, unlike direct bookings. [PHASES] [REGISTER]
- Vendors checks a broad delivery capability for its supplier shortcut; the API requires authority over the particular service. [VENDORS] [AUTH]
- Supplier-account response writes lack the active-service check used by emailed links. A cancelled service can retain an issued RFP and invited candidates. This is a source-level write-guard gap, not a claim of an observed incident. [RESPONSES] [CANCEL]
- Recommendation changes commercial forecast evidence but only invalidates the procurement query. [RECOMMEND] [QUERY]
- Issued scope is intentionally immutable, but the error suggests an amendment action that has no exposed implementation. Reopening a package can change its service brief while the issued RFP retains its original scope. [RFP-EDIT] [SERVICE-EDIT] [PROC-API]

**Review status:** this is the pre-implementation baseline. The user subsequently authorized implementation; follow ADR-027 and docs/product/services-register-information-hierarchy.md for current changes and verification. No navigation, authorization, API, or domain changes were implemented for this review. Earlier Services card presentation work remains uncommitted and unfinished; it is not approval of this proposal. Runtime behavior remains unverified by this review.

## 2. Scope

**Included responsibilities:** the event Services and Vendors registers; service detail; route selection; contextual supplier discovery; RFP preparation, invitation, response, recommendation and award; direct-booking approval; agreement confirmation; delivery and acceptance entry points; permissions; query refresh; notification destinations; cancellation and retained history.

**Excluded responsibilities:** supplier organization registration redesign, the global supplier directory, legacy provider-assignment workflows, invoice/payment processing, overall event stage governance, and a package planning redesign. Their relevant boundaries are recorded without proposing a general rewrite.

**Related subsystems:** Master Plan owns packages and approved planning baselines; Budget owns commercial ledger/forecast presentation; Documents stores evidence; collaboration supplies assignments, activity and notifications; provider management and the vendor application supply directory/account access; email delivers invitations; Geoapify supports optional external discovery.

Source inspected spans UI components, hooks, API controllers, application services, permission checks, domain records, migrations, invitation delivery, and supplier entry points.

### Baseline evidence

The former VendorsView is available in Git commit 054bdfd7 at client/apps/eventorch-app/src/features/procurement/components/rfp-builder/vendors-view.tsx. Its supplier shortcut used canEventAction(actor, MANAGE_ASSIGNED_DELIVERY) at line 196; its collection filtered sourcingRoute === RFP at lines 207–229; and its row opened /coordination/services/:engagementId at line 106. That duplicate register was removed during the authorized follow-up. Other source anchors describe the working copy inspected for this baseline and may move during implementation.
 Evidence anchors are attached throughout. ADR-014 describes sourcing; ADR-009 describes acceptance; ADR-026 records the current package-lock direction but is marked Proposed (implemented for review). Current code is authoritative. [SOURCING-ADR] [ACCEPTANCE-ADR] [LOCK-ADR]

The two supplied screenshots are visual context from the user. They do not establish runtime permissions, actual database state, or behavior beyond the visible page contents.

## 3. Current Behavioral Model

### Purpose

Coordinate external services needed by delivery packages, choose and authorize a supplier, then record delivery and acceptance. Responsibility is distributed coherently in the domain but split confusingly across two event registers. [SERVICES] [VENDORS] [DETAIL]

### Actors

| Actor | Participation and limits |
|---|---|
| Lead Planner | Can source event services and approve supplier awards/direct bookings; also governs package approval. These are separate decisions. |
| Assigned Package Lead | Can source services in their package. May reopen their approved package for definition changes; cannot approve a supplier award merely because they lead the package. |
| Assigned service coordinator | Can source the named service. Requires active package membership linked to that service; no authority over a colleague's service follows automatically. |
| Explicit sourcing delegate / organization manager | Sourcing authority may follow a scoped MANAGE_SERVICE_SOURCING grant or EVENTS_MANAGE_ALL. These do not replace the exact Lead Planner requirement for financial award approval. |
| Delivery Lead / other package members | Delivery and acceptance capabilities are evaluated separately. A delivery role alone does not confer all service sourcing powers. |
| Event reader | May read accessible event data; action visibility is more restrictive and sometimes incorrectly hides the detail link with the mutation capability. |
| Supplier | Receives a scoped invitation or uses a supplier-organization inbox; submits one proposal or declines, subject to candidate/request/deadline rules. Cannot see another organization's request through the account route. |
| Application, email and storage services | Persist state, ledger evidence and activity; deliver invitations; store PDF evidence. Email delivery is not guaranteed by saving an invitation. |

Authority evidence: service-scoped sourcing and exact approval checks in EventPermissions; action-specific checks in both controllers. [AUTH] [PROC-API] [DELIVERY-API]

### Entry

| Entry | Context and behavior |
|---|---|
| Event sidebar Services | Loads commercial packages, procurement and team data; groups service needs under packages. |
| Event sidebar Vendors | Loads the same commercial/procurement collections, filters to RFP services and exposes sourcing shortcuts. |
| Package service section | Creates/edits a service within its package; planning edits require a mutable package. |
| /events/:eventId/coordination/services/:serviceId | Canonical service workspace, used from both registers, packages and service notifications. Missing resources show a return to Services; query errors offer retry. |
| Find/Add suppliers dialog | Receives one existing RFP; supports registered suppliers, saved providers and explicit external discovery. Shortlisting is distinct from inviting. |
| Emailed /quote/:token | Token-scoped supplier entry with expiry and active-sourcing validation. |
| Supplier workspace request detail | Supplier-organization-scoped request, submission and decline endpoints. |
| Notifications | SERVICE_ENGAGEMENT links to service detail. Legacy PROVIDER_INVITATION / PROVIDER_ASSIGNMENT links to Vendors, so route compatibility is required. |

[NAV] [DETAIL] [DISCOVERY] [RESPONSES] [SUPPLIER-API] [NOTIFICATIONS]

### Journey

**RFP:** package service → choose RFP route → prepare draft → shortlist suppliers → issue request → explicitly invite each supplier → wait for responses → compare → recommend → Lead Planner approves award → coordinator confirms arrangement → start delivery → mark delivered → accept linked outputs or complete the separate service acceptance check.

Issuing does not send invitations. The invitation journey captures its recipient separately. A failed email can leave a saved invitation in DELIVERY_FAILED and must be retried without pretending the earlier write failed. [ISSUE] [INVITE]

**Direct booking:** choose route → enter provider, positive amount and offer PDF → send for Lead Planner approval → wait → approve or return with reason → upload agreement PDF and reference → confirm arrangement → delivery → acceptance. Rejected offers can be revised and resubmitted. [BOOKING]

**Definition changes:** package READY → assigned Package Lead explicitly reopens to DRAFT → edits → submits PLANNED → Lead Planner approves READY. Sourcing and delivery execution are separate from the planning lock; READY does not block those execution operations. [LOCK-ADR] [SERVICE-EDIT]

**Alternative/exit paths:** suppliers may decline; uninvited shortlist entries may be removed; invitations may be revoked; selected deadlines may be extended; services may be cancelled with a reason. New OTHER_ARRANGEMENT selection is disabled because supporting-document handling is not implemented. [PROC-API] [BOOKING]

After route selection, state refresh reveals the next task. Creating an RFP closes the draft dialog and shows a toast; it does not automatically open shortlisting. Recommendation and award refresh the workspace and use toasts. Existing invitation handling has its own dialog. Major lifecycle actions do not consistently follow the repository's guided journey and terminal-success rule. [DETAIL] [RFP-PANEL] [FRONTEND-RULES]

### Actions

| Action / owner | Preconditions → result and side effects | Continuation / failure |
|---|---|---|
| Create/edit definition / authorized package actor | Mutable package; required brief, valid dates, estimate and coordinator → saved service and activity. | Return to package/service context; failed validation leaves mutation rejected. |
| Choose route / sourcing actor | Active service, procurement not started → RFP or DIRECT_BOOKING. | Refresh next task; unsupported route explains limitation. |
| Create/edit RFP / sourcing actor | RFP route; one active request; draft required for edits; scope/criteria/date validation → saved draft. | Dialog closes on success; failure stays available for correction. |
| Shortlist/remove / sourcing actor | Correct RFP; candidate state/duplicates guarded → supplier snapshot added or eligible shortlist entry removed. | Contextual dialog; does not dispatch an invitation. |
| Issue/invite/revoke/extend / sourcing actor | State, contact and date guards → issued request or changed invitation/deadline; invite persists before outbound email. | Explicit per-supplier send; partial email failure retains state and retry. |
| Quote/decline / supplier | Correct account or token; accepting RFP/candidate and deadline → response or decline; quote notifies package participants. | Supplier receipt/detail refresh; account and token activity checks differ. |
| Record quote / sourcing actor | Invited candidate and valid quote → stored proposal and updated request. | Planner-entry deadline policy differs from supplier-entry validation; intent unclear. |
| Recommend / sourcing actor | Received proposals; eligible proposal → RECOMMENDED; previous recommendation cleared; forecast quote appended. | Toast says sent for approval; no explicit approval notification found in this path. |
| Approve award / Lead Planner | Recommended RFP and proposal → AWARDED; provider bound; commitment appended; competing live invitations revoked. | Workspace refresh; arrangement remains a separate task. No explicit RFP return-for-revision endpoint found. |
| Submit/decide direct booking / sourcing actor then Lead Planner | Valid offer PDF and amount → PENDING_APPROVAL → APPROVED or REJECTED; approval records commercial evidence; decision notification sent. | Rejection includes reason and resubmission; approval leads to agreement. |
| Confirm arrangement / sourcing actor | RFP award plus reference, or approved direct booking plus agreement PDF/reference → CONTRACTED. | Ready to start service delivery; evidence failures reject operation. |
| Start/mark delivered / authorized service actor | Guarded execution states → IN_DELIVERY → DELIVERED. | Linked output review or standalone completion check remains. |
| Accept / acceptance-capable actor | Delivered service; required output acceptance or completion-check evidence → accepted result. | Final acceptance is distinct from delivered and financial settlement. |
| Cancel / authorized package actor | Active execution package, nonterminal service, reason → CANCELLED and inactive. | History retained; current cancellation does not revoke its RFP invitations. |

[SERVICE-EDIT] [BOOKING] [PROC-API] [ISSUE] [INVITE] [RESPONSES] [RECOMMEND] [CANCEL] [ACCEPTANCE]

### States

Persisted state dimensions must remain distinct:

- Package baseline: DRAFT, PLANNED, READY; archived package conditions include CANCELLED and CLOSED.
- Service lifecycle: NEED_IDENTIFIED, BRIEF_READY, SOURCING, QUOTES_RECEIVED, RECOMMENDED, AWARD_PENDING, AWARDED, CONTRACTED, IN_DELIVERY, DELIVERED, ACCEPTED, CLOSED, CANCELLED.
- Sourcing route: UNDECIDED, RFP, DIRECT_BOOKING, OTHER_ARRANGEMENT; the last is unavailable for new selection.
- Direct-booking decision: NONE, PENDING_APPROVAL, REJECTED, APPROVED.
- RFP: DRAFT, ISSUED, RESPONSES_RECEIVED, EVALUATION, RECOMMENDED, AWARDED, CLOSED, CANCELLED.
- Candidate: SHORTLISTED, INVITED, DELIVERY_FAILED, REVOKED, DECLINED, RESPONDED.
- Proposal: RECEIVED, UNDER_REVIEW, RECOMMENDED, REJECTED, AWARDED.

These enums do not establish a usable transition for every declared value. Dedicated procurement operations, rather than freely advancing service status, own sourcing transitions. For example, recommend changes RFP/proposal state without setting the service to AWARD_PENDING. [RECOMMEND] [DOMAIN]

UI states include loading, populated, no packages, no service needs, filtered empty, pending mutation, retryable errors, read-only history and degraded procurement/team dependencies. Services and Vendors have separate derived phase functions; service detail also derives its current task independently. Filters/search are local component state. [SERVICES] [VENDORS] [PHASES] [REGISTER] [DETAIL]

### Transitions

The operative current transitions and side effects are mapped in section 4. A denied/invalid mutation should leave its prior persisted state; invitation email is the explicit partial-success exception. Transactions, entity versions and database uniqueness constrain writes, but they do not prove concurrency behavior at runtime. [DOMAIN] [SCHEMA] [INVITE]

### Feedback

Existing strengths are contextual task headings, date/amount validation, scoped invitation dialogs, visible read-only history, retry notices and direct-booking revision reasons. Weaknesses are inconsistent register phases, heavy repeated information, transient approval receipts, and loss of register search/filter context when navigating back. Supplier activity on Vendors counts all candidates as shortlisted, including candidates in later states. [DETAIL] [RFP-PANEL] [VENDORS]

### Rules

One active RFP per service; one candidate per RFP/provider; one proposal per RFP/candidate. Issued scope is immutable. Shortlist and dispatch are separate. Response deadlines are constrained by the event/package/service preparation window. Supplier quote amounts and direct-booking amounts must be positive; direct booking requires validated PDFs. Award creates a commitment; recommendation records forecast evidence. A planning lock does not itself stop authorized sourcing/delivery. Output-linked acceptance and completion-check acceptance are separate supported paths. [SCHEMA] [RFP-EDIT] [BOOKING] [RECOMMEND] [ACCEPTANCE-ADR]

### Permissions

Tenant/event/resource validation and server action checks are authoritative. Frontend canSourceService reflects service-scoped sourcing, but Vendors uses MANAGE_ASSIGNED_DELIVERY for its quick action. Services also uses sourcing permission to determine whether its service title can open detail, mixing read access with mutation access. Completion acceptance is independently capability-checked. [AUTH] [SERVICES] [VENDORS] [DELIVERY-API]

### Failure Paths

Commercial workspace failure blocks the Services collection. Procurement failure preserves service information with a warning, but its RFP map becomes empty, which can make an existing request appear absent to derived labels/actions. Vendors hides its whole register if either dependency fails. Detail preserves nonsourcing data when procurement fails. [SERVICES] [VENDORS] [DETAIL]

Invalid scope, dates, documents, inactive state, missing resource or permission reject server actions. Email failure after invitation persistence is explicitly recoverable. Token expiry blocks emailed access. Account response writes do not share the token path's active-sourcing guard. Database uniqueness/versioning exists; user-facing recovery for every concurrent-write race is unclear from current implementation. [RESPONSES] [INVITE] [DOMAIN] [SCHEMA]

### Exit

Valid exits include return to Services/package, waiting for supplier response or approval, delivery/acceptance completion, cancellation with retained history, or navigation away. Saved records survive navigation; persistence of every unsaved draft across navigation is unclear from current implementation. Budget remains the financial destination. Old notification links can enter Vendors and need compatibility if that route changes. [NOTIFICATIONS] [DETAIL]

## 4. State Transition Map

**CURRENT BEHAVIOR — actual operations, not an assumed linear enum progression.**

| Current state → action → next state | Guard / actor | Side effects and feedback |
|---|---|---|
| Package READY → reopen → DRAFT → submit → PLANNED → approve → READY | Assigned Package Lead reopens/submits; Lead Planner approves; governance reopen remains separate. | Planning unlock/relock; sourcing state is not reset merely by reopening. |
| UNDECIDED → choose route → RFP or DIRECT_BOOKING | Service sourcing authority; active package/service; no started procurement. | Refreshes task; no external dispatch. |
| No RFP → create → DRAFT → shortlist → DRAFT → issue → ISSUED | Service sourcing authority; scope/criteria/date; nonempty shortlist before issue. | Stores immutable issued request; sending still required. |
| SHORTLISTED → invite → INVITED / DELIVERY_FAILED | Issued accepting RFP; valid recipient; deadline guard. | Saved token/invitation precedes email. Failure does not erase invitation; retry is explicit. |
| INVITED / DELIVERY_FAILED → supplier quote → RESPONDED; RFP → RESPONSES_RECEIVED | Candidate/account/token and response guards. | Stores proposal; quote notification. Account route omits active-sourcing guard. |
| INVITED / DELIVERY_FAILED → decline → DECLINED | Accepting request; deadline guard. | Stores response time/reason. Token path also checks active sourcing. |
| Live invitation → revoke → REVOKED | Sourcing actor, eligible invitation. | Invalidates invitation access; history retained. |
| RFP ISSUED → extend deadline → ISSUED | No proposals; future bounded date. | Explicit deadline update, not a scope amendment. |
| RFP RESPONSES_RECEIVED / RECOMMENDED → recommend → RECOMMENDED | Sourcing actor; eligible proposal. | Replaces recommendation; appends forecast quote. Service AWARD_PENDING not set. |
| RFP RECOMMENDED → award → AWARDED; service → AWARDED | Exact Lead Planner; recommended proposal. | Commitment, chosen supplier, approval identity/time; other active invitations revoked. |
| Booking NONE / REJECTED → submit → PENDING_APPROVAL | Sourcing actor; provider, positive amount, valid offer PDF. | Stores evidence and notifies Lead Planner. |
| Booking PENDING_APPROVAL → decide → APPROVED / REJECTED | Lead Planner; reason required for rejection. | Commercial evidence on approval; coordinator notification; revision path on rejection. |
| Awarded RFP / approved booking → confirm arrangement → CONTRACTED | Sourcing actor; route-specific reference/evidence. | RFP reference required; booking agreement PDF also required. |
| CONTRACTED → start → IN_DELIVERY → mark delivered → DELIVERED | Execution permission and lifecycle guards. | Activity/status feedback; not automatic acceptance. |
| DELIVERED → accept via supported evidence path → accepted result | Acceptance capability; linked output path or explicit standalone completion check. | Review evidence retained; no automatic financial settlement. |
| Nonterminal service → cancel with reason → CANCELLED, inactive | Authorized package action; execution package active. | Retains history; no RFP invitation revocation in this operation. |

Failures normally retain the prior state and require correction/retry. Unknown outcomes require refetch rather than repeating an irreversible action blindly. Existence of a declared EVALUATION, RFP CLOSED or CANCELLED value is not evidence of a complete UI transition into it. [PROC-API] [RECOMMEND] [BOOKING] [INVITE] [CANCEL]

## 5. Workflow Map

**CURRENT:**

    Package service ── Services register ──┐
                                          ├─ Service workspace ─ route-specific sourcing
    Same RFP service ── Vendors register ──┘                         │
                         └─ supplier dialog                         ├─ Lead Planner decision
                                                                   └─ agreement → delivery → acceptance

The split is between views of the same service, not between independently owned service and supplier workspaces. A supplier may supply multiple services, but Vendors currently does not organize records around that supplier relationship. [VENDORS]

**PROPOSED:**

    Package / notification / Services navigation
                      │
       Services & suppliers register
       All · Sourcing · Delivery · History
       search / package / owner / needs-action / approval filters
                      │
               One service workspace
                      │
         scope → route → supplier decision → agreement → delivery → acceptance
                   ├─ RFP: draft → shortlist → issue → invite → quotes → recommendation → award
                   └─ Direct booking: offer → approval / revision → agreement

The supplier directory remains a contextual selection source. Budget remains the financial record. Package approval remains the definition lock. None becomes an extra mandatory navigation stop between service tasks.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
|----|----------|---------|----------|--------|
| G01 | Duplicated | Two event registers represent the same service needs and lead to the same detail. Vendors excludes direct bookings/undecided routes despite broad supplier wording and an empty state implying no supplier needs. | Vendors RFP-only filter and same serviceHref; Services allNeeds; sidebar. [VENDORS] [SERVICES] [NAV] | Users must infer where to work and why counts differ. |
| G02 | Inconsistent | RFP RECOMMENDED remains In market; awarded RFPs are Secured before arrangement confirmation. Direct booking has separate approval/agreement phases. Accepted/closed services share Delivered rollup. | Both derived helpers and detail task logic. [PHASES] [REGISTER] [DETAIL] | Approval work and remaining obligations are obscured. |
| G03 | Contradictory | Vendors authorizes its supplier shortcut using event delivery capability, whereas the API checks service-specific sourcing authority. Services also hides its detail link using mutation permission. | Vendors canManage; Services workspaceHref; EventPermissions. [VENDORS] [SERVICES] [AUTH] | Valid assignees lose shortcuts; other roles can encounter denials; readers lose useful context. |
| G04 | Unsafe | Account quote submissions/declines bypass the active-sourcing guard applied to token entry. Service cancellation leaves RFP/candidates intact. | submitSupplierQuoteRequest / requireSupplierCandidate vs loadInvitationCandidate; cancelEngagement. [RESPONSES] [CANCEL] | A supplier-account API call can write to an archived/cancelled service while request/candidate status still accepts responses. Runtime reproduction was not performed. |
| G05 | Fragile | Recommendation appends forecast evidence but invalidates procurement only. Procurement inherits a five-minute freshness window; commercial workspace overrides it to ten seconds. Focus refresh is disabled by the shared default. | recommend/recordSupplierQuote; mutation invalidation and query defaults. [RECOMMEND] [QUERY] [QUERY-DEFAULTS] [COMMERCIAL-QUERY] | Service/Budget figures can remain stale after a successful recommendation. |
| G06 | Missing | RFP recommendation uses a success message implying an approval handoff, but no explicit Lead Planner notification exists in that path; no dedicated return-for-revision action is exposed. Direct booking implements both. | recommend path, controller surface, direct-booking decision. [RECOMMEND] [PROC-API] [BOOKING] | Approver discovery and revision ownership depend on revisiting pages or outside coordination. |
| G07 | Ambiguous | Issued RFP editing directs users to create an amendment, but no amendment endpoint is exposed. A reopened package can change service scope while its issued request remains a fixed snapshot. | updateRfp; updateEngagement; controller routes. [RFP-EDIT] [SERVICE-EDIT] [PROC-API] | No complete in-product recovery for a material post-issue scope change. |
| G08 | Inconsistent | Register rejects zero estimates as Needs setup regardless of package budget treatment; detail permits zero for sponsored/in-kind/internal-resource planning. | serviceRegisterPhase vs allowsNoCost. [PHASES] [DETAIL] | A service can appear blocked in its collection and ready in detail. This does not imply zero-price supplier quotes should be accepted. |
| G09 | Fragile | Procurement error is represented as no RFP in Services; closed packages can still enter live collections; Vendors counts every candidate as shortlisted. | allNeeds fallback; package filters; VendorPipelineRow activity summary. [SERVICES] [VENDORS] | Unavailable data can look absent; archived work can attract live shortcuts; activity labels mislead. |
| G10 | Inconsistent | Major issue/award/booking actions do not consistently provide the required guided confirmation and terminal receipt; draft creation leaves the next required task separate. | Inline issue/award callbacks, booking form, createRfp success; frontend rule. [RFP-PANEL] [DETAIL] [FRONTEND-RULES] | Higher-impact steps have weaker context, recovery and continuation than repository policy requires. |
| G11 | Fragile | Search/filter state is local; detail returns to a generic Services URL; dense cards repeat package financials and brief information at equal prominence. | register state, detail backHref and user screenshots. [SERVICES] [VENDORS] [DETAIL] | Users lose their working subset and scan many competing facts to find the next action. |

G01/G11 are information-architecture and interaction findings. G02–G10 include behavioral correctness work; hiding the Vendors link alone does not resolve them.

## 7. Corrected Behavioral Model

### Purpose

Give each service one visible journey from an accountable package requirement to accepted delivery, with supplier sourcing as a route within that journey and clear handoffs between preparer, approver and delivery reviewer.

### Actors

Preserve existing actors and resource boundaries. Make each record's next responsible person visible: coordinator/Package Lead for preparation, Lead Planner for financial approval, assigned delivery/review actor for acceptance, supplier for a pending response. A single navigation destination does not grant a single broad management permission.

### Entry

- Keep **Services** in the event sidebar; page title **Services & suppliers**.
- Keep /coordination/services/:serviceId as canonical detail and preserve service notification links.
- Route /coordination/vendors to the new Sourcing view, preserving relevant legacy entry context. Audit provider-invitation notifications before removing any old component.
- Package service creation stays package-scoped. An Add service entry may ask for a package and continue into that existing workflow; it must not create an unattached service or duplicate ownership rules.
- Supplier email/account entries remain separate external access channels with equivalent service-activity rules.

### Journey

**Collection:** All, Sourcing, Delivery and History are views of one collection, with shared search and filters in the URL. Sourcing includes RFP and direct booking. Needs my action derives from the actor's actual permitted action and responsibility. Waiting for someone else remains visible with the named owner. Approval is a filter/queue for the Lead Planner, not another top-level destination.

**Scan:** show service name, package context, next task/status, responsible person, ready-by date and one contextual action. Allow optional package grouping. Keep package code, full brief, coverage and supporting commercial figures in disclosure/detail. Show at most a small set of useful overall counts; use Budget for full forecast/funding analysis. Never imply filtered subtotals are event totals.

**Detail:** preserve the existing workspace; organize it into Scope, Supplier & agreement, and Delivery & acceptance areas. Keep the current task and four broad milestones prominent: Define need → Secure supplier → Deliver service → Accept completion. Route-specific substeps remain visible inside the supplier area.

**RFP:** choose route → prepare request → shortlist → confirm issue → invite explicit recipients → await quotes → compare and recommend → Lead Planner approve or return for revision → confirm agreement → delivery → acceptance. Return-for-revision retains quotes, explains the reason and hands responsibility back to the preparer; its persisted representation needs an explicit design decision.

**Direct booking:** choose route → offer modal → confirm send for approval → approval receipt/wait → approve or revise → agreement evidence → delivery → acceptance. Both routes appear in the same approval and agreement-needed views.

**Approved package changes:** the existing lock/reopen banner remains the entry for definition changes. Reopening does not silently rewrite an issued request or erase a supplier commitment. Identify material scope/date/amount changes and explain their impact before saving. A complete amendment/reissue policy is a separate prerequisite for expanding post-issue editing.

### Actions

Use outcome-based actions such as Choose sourcing route, Prepare supplier request, Find suppliers, Invite to quote, Review supplier award, Record agreement, Start delivery, Review completion. Show one primary task; secondary history/edit actions remain available when authorized.

After confirmed route selection, open the appropriate preparation step. After creating the first request, continue to shortlisting when no shortlist exists. After shortlisting, keep selection available and expose Review and issue; do not automatically issue or send. Dispatch, approval submission and award need explicit review/confirmation and a dismissible success receipt naming the result and next owner. After approval, offer Record agreement without automatically asserting that an agreement exists. Failed/partially sent actions stay at the relevant step.

### States

Keep the persisted dimensions in section 3. Introduce a single derived presentation model consumed by collection and detail; it should return phase, next task, responsible actor, allowed actions, waiting reason and dependency availability.

| Proposed visible phase | Meaning and next step |
|---|---|
| Needs setup | Missing required definition, coordinator, permitted estimate or route; complete the specific prerequisite. |
| Sourcing | Prepare request/offer, invite suppliers, wait for or compare quotes; use precise substatus. |
| Awaiting approval | RFP RECOMMENDED or booking PENDING_APPROVAL; Lead Planner reviews. |
| Needs revision | Returned booking/recommendation; preparer acts on the reason. RFP representation to be decided. |
| Agreement needed | RFP AWARDED without arrangement, or approved booking without agreement confirmation. |
| Ready for delivery | CONTRACTED with route-specific evidence satisfied. |
| In delivery | Service execution in progress. |
| Awaiting acceptance | DELIVERED with outstanding evidence/review. |
| Accepted | Acceptance completed; retain the distinction from merely delivered. |
| Cancelled / archived | Historical read-only record; no live sourcing action. |
| Sourcing status unavailable | Dependency unavailable; preserve known facts, do not infer no request. |

This is a view model, not a request to migrate every service to a new status enum. Closing a record and financially settling it remain separate domain events.

### Transitions

Preserve guarded mutations and their audit evidence. Correct the projection so RFP recommendation enters Awaiting approval and award enters Agreement needed. One route's success must refresh every affected collection/financial projection. Cancellation/closure must block supplier writes through both account and token channels. Show pending ownership immediately after success and retain an explicit back route with the working filters.

### Feedback

Use existing shared notice, empty-state, modal, fact and action compositions. Match notice illustrations to the actual state using the adapted GitLab catalogue; do not use a search illustration for approval, lock, delivery or completion. State-specific text must name the task and owner. Use status text as well as color. No new horizontal separators; use spacing and hierarchy per repository policy.

Keep external dispatch receipts durable enough to understand recipient, result and remaining action. Treat DELIVERY_FAILED as saved invitation plus uncertain/failed email, with resend and contact correction. Expose read-only records without presenting disabled mutation controls as the only way to understand them. Keyboard, narrow-width and assistive-technology behavior remain implementation requirements, not verified properties of this review.

### Rules

Maintain one service identity and existing service/RFP/candidate/proposal/ledger relationships. Retain unique active-RFP and quote constraints. Do not collapse package approval, supplier award, agreement confirmation, service acceptance or payment into one Approved state. Respect package budget treatment when determining definition readiness; keep quote/booking validation separate. Never silently mutate issued scope. Keep unsupported OTHER_ARRANGEMENT unavailable with its reason until an evidence workflow exists.

### Permissions

Read accessible service detail with read authority; gate each action independently. Use service-scoped sourcing checks consistently on register shortcuts, detail and APIs. Reserve award/direct-booking decision to Lead Planner as currently enforced. Derive acceptance from its own capability. Package definition edits and reopen actions keep their separate controls. Changing navigation must not broaden any actor's rights.

### Failure Paths

Preserve independent readable data when a dependency fails. Mark dependent status unknown and disable only actions whose preconditions cannot be established. Retain form input on rejected sends. Refetch after conflict or uncertain result before offering another obligation-creating action. Reuse request identity for invitation retry; never show success until the action's known part completes. Keep cancellation/history and invalid/expired access explanations actionable without revealing another tenant's data.

### Exit

Every detail view returns to its originating filtered collection or package. Explicit waiting exits identify who acts next and where the record can be resumed. Cancelled/accepted work is reachable in History. Supplier receipts return to their own request inbox, not planner navigation. Budget/Documents remain contextual destinations rather than mandatory detours to complete a supplier task.

## 8. Permission Matrix

**Target presentation preserves current server authority except for correcting inconsistent guard use.**

| Capability | Actor | Allowed | Conditions |
|------------|-------|---------|------------|
| Read register/service/history | Actor with event read access | Yes, within existing data visibility | No implied mutation permission; supplier access remains candidate-scoped. |
| Create/edit service definition | Actor with package definition authority | Conditional | Mutable package, service rules, package-scoped action; reopening approval first when required. |
| Reopen approved package | Assigned Package Lead; separate governance actor | Conditional | Existing READY → DRAFT rules and banner. No new sourcing permission. |
| Choose route, draft request, shortlist, invite, recommend, record arrangement | Lead Planner, assigned Package Lead/coordinator, explicit sourcing delegate, qualifying organization manager | Conditional | canSourceService for this event/package/service and active state; exact mutation preconditions. |
| Source unrelated services | Another package's coordinator / ordinary delivery member | No by assignment alone | Requires independent explicit authority. |
| Approve supplier award/direct booking | Event Lead Planner | Yes | Exact current approval checks, pending/recommended state and evidence/capacity rules. |
| Approve award solely by EVENTS_MANAGE_ALL | Organization manager without Lead Planner role | No under current rule | Sourcing grant does not imply award authority. |
| Start delivery/mark delivered | Actor authorized for that service execution operation | Conditional | Existing action-specific API guard and state. |
| Accept completion/output | Actor with appropriate acceptance capability | Conditional | Existing package/output review authority and evidence requirements; not inferred from sourcing role. |
| Submit/decline quote | Scoped token holder or matching supplier organization | Conditional | Same active-service/RFP/candidate/deadline guard through both entry channels. |
| Change issued RFP scope | Any actor | No silent edit | Explicit amendment/reissue policy required before enabling a replacement action. |

[AUTH] [PROC-API] [DELIVERY-API] [LOCK-ADR]

## 9. Failure Matrix

**Desired behavior; current divergences are identified above.**

| Failure | Resulting State | User Feedback | Recovery |
|---------|-----------------|---------------|----------|
| Commercial collection unavailable | Collection unavailable; no new inferred records | Service register could not load | Retry collection without navigating away. |
| Procurement unavailable | Known service data retained; sourcing state unavailable | Sourcing status could not load | Retry dependency; no Prepare RFP based on assumed absence. |
| Team/authorization unavailable | Known data retained; names/capabilities unresolved | Ownership/available actions could not load | Retry; do not broaden authority or mislabel ownership. |
| Invalid scope/date/amount/PDF | Prior state retained | Specific validation at affected field/step | Correct in place with entered values preserved. |
| Email fails after invitation saved | Existing invitation retained, DELIVERY_FAILED or documented uncertain delivery | Invitation saved; delivery needs attention | Correct recipient/resend through existing invitation, no duplicate shortlist. |
| No responses / all decline | Request remains in sourcing | Waiting/no accepting suppliers and named owner | Add/invite eligible suppliers or use permitted deadline extension; scope replacement needs explicit policy. |
| Approver returns booking/recommendation | Revision required; evidence retained | Reason and responsible preparer | Revise/resubmit; RFP return action requires implementation. |
| Package/service cancelled or closed | Read-only history | No longer accepting supplier responses | Shared write guard for account/token; no live invitation CTA. |
| Token invalid/expired or wrong supplier account | Access blocked; no mutation | Scoped access explanation | Authenticate with invited identity or request renewed invitation where authorized. |
| Unauthorized/forbidden/missing resource | No mutation; safe limited detail/error | Access unavailable or record not found | Correct account/context or return to accessible collection. |
| Conflict or timeout with unknown result | Persisted result unresolved until refreshed | Refresh before retrying this action | Refetch authoritative state; avoid blind repeat of dispatch/award. |
| Storage/ledger operation fails | Successful completion not asserted | Evidence/approval could not be saved | Retain input and retry after dependency recovery; file compensation behavior is unclear from this review. |
| Material scope change after issue | Existing issued snapshot retained | Current request differs from proposed change | Explain block; provide a real amendment/reissue path only after its policy is defined. |

## 10. Implementation Plan

Order below follows the required review categories. Sequence numbers provide the suggested delivery order across categories. No new framework, dependency or generic workflow engine is required.

### Behavioral correctness

**1. Close archived-response writes (G04).** Problem: account and token routes apply different activity guards. Desired behavior: one authoritative accepting-responses check for submit/decline through every channel, preserving readable history. Affected: ProcurementService supplier/token helpers and PackageDeliveryService cancellation interaction. Dependencies: existing activity definitions. Risk: older account requests may correctly stop accepting responses; do not erase their history.

**2. Make approval handoffs complete (G02, G06).** Problem: recommendations are difficult to discover and RFP revision has no explicit handoff. Desired behavior: visible pending decision, approver notification, approve/return path, preparer reason and retained evidence. Affected: ProcurementService, collaboration notifications, procurement API/client and service workspace. Dependencies: decision on the smallest persisted representation for RFP return/revision. Risk: avoid treating a request to revise as a supplier rejection or erasing the recommended quote audit trail.

### State model

**3. Centralize derived phase and next action (G02, G08, G09).** Problem: three projections disagree. Desired behavior: one pure feature-level resolver consumes package, service, RFP, availability and actor context; differentiates approval, agreement, delivered/accepted and archived state. Affected: planner-language, service-register-model, ServicesView, VendorsView and ServiceWorkspaceView. Dependencies: sequence 2's target transitions; no initial database enum migration. Risk: retain valid direct-booking/sponsored cases and never infer missing RFP from failed retrieval.

### Business rules

**4. Specify post-issue scope changes (G07).** Problem: the current error promises an unavailable amendment and editable package scope can diverge. Desired behavior: name the issued snapshot, block unsupported material amendments with a real explanation, then define explicit amendment/reissue and downstream approval/commitment treatment. Affected: ADR-014, updateEngagement, updateRfp and associated forms. Dependencies: user decision on amendment/approval policy. Risk: supplier fairness, duplicate commitments and historical evidence; do not silently synchronize scope or rewrite applied migrations.

### Permissions

**5. Use per-record authority consistently (G03).** Problem: broad event capability controls a service shortcut; read links require write capability. Desired behavior: read navigation follows read permission; each next action uses its exact sourcing/approval/acceptance capability and active state. Affected: register row actions, authorization utilities, service detail and controllers as needed. Dependencies: derived action resolver. Risk: avoid widening assignment beyond the specific service/package; financial approval remains Lead Planner only.

### API/backend

**6. Refresh all affected projections (G05).** Problem: recommendation changes financial evidence but commercial data stays cached. Desired behavior: recommendation success invalidates procurement and relevant commercial/forecast query keys, consistent with its actual side effects. Affected: procurement use-planning hooks and financial query dependencies. Dependencies: existing service mutation abstraction. Risk: duplicate refetches; keep updates scoped to the event.

**7. Implement only the missing handoff contracts.** Problem: return-for-revision/notification may require explicit server support. Desired behavior: narrow commands with reason, actor, timestamps and resource checks. Affected: ProcurementController, ProcurementService, DTO/client wrappers and collaboration destinations. Dependencies: sequence 2/4 policy decisions. Risk: possible migration/contract work belongs to this later behavior change; the initial navigation/register consolidation needs neither a schema migration nor a new sourcing backend.

### UI

**8. Consolidate navigation and registers (G01, G11).** Problem: users choose between two views of the same service. Desired behavior: Services sidebar entry, Services & suppliers page, All/Sourcing/Delivery/History views with URL-backed context, and contextual supplier discovery from existing detail. Affected: event-navigation, ServicesView, Vendors route, register components and notification compatibility. Dependencies: shared phases/actions and permission alignment. Risk: preserve old URLs, package entry context and legacy provider-invitation destinations; do not create equal Services/Vendors tabs that repeat the split.

**9. Complete information hierarchy and guided task continuation (G10, G11).** Problem: repeated details crowd scanning; major lifecycle actions have uneven confirmation/receipts. Desired behavior: compact task-first rows, optional package grouping, disclosure of full context, guided issue/approval/award flows and explicit safe continuation. Affected: existing service register work, DetailDisclosure/RecordFacts shared compositions, ServiceWorkspaceView and RfpWorkingPanel. Dependencies: agreed collection design and next-action model. Risk: preserve keyboard focus, all details/search matches and narrow layouts. Earlier card work has an unresolved narrow-width disclosure header; finish it during implementation, not as part of this review.

### Feedback/errors

**10. Separate absent, unknown, waiting and historical (G06, G09).** Problem: failures and coarse counts misrepresent work. Desired behavior: independent retries, unknown sourcing state, actual candidate-state counts, state-specific illustration/message and explicit owner handoff. Affected: collection selectors, notice/empty-state call sites, guided receipts and notification links. Dependencies: resolver availability dimension and backend notification support. Risk: do not announce successful delivery/approval after a partial write or expose cross-tenant information.

### Cleanup/refactoring

**11. Retire duplicate register logic after compatibility is in place.** Problem: multiple phase/task implementations drift. Desired behavior: one collection projection, one source for action rules, existing reusable supplier/RFP components retained, old Vendors route kept as compatibility entry. Affected: VendorsView, planner-language projections, new register helpers, docs and ADR. Dependencies: sequences 1–10 as applicable; navigation consolidation can be delivered separately from the policy-heavy amendment branch. Risk: preserve historical entry points and unrelated provider workflows; no broad package/UI rewrite.

## 11. Verification Boundary

This review used repository source, project instructions, relevant ADRs, schemas and the two supplied screenshots. It did not query live records. Proposed behavior is distinguished from implemented behavior, and static code gaps are not reported as reproduced incidents.

**No automated tests, manual tests, or browser validation were performed as part of this subsystem review because the developer will test manually.** Runtime, visual, accessibility, console, network, email, supplier-account and concurrency behavior therefore remain unverified by this review. No test plan or test scenarios were generated.

Earlier card implementation checks occurred before this review request and are separate evidence. They do not validate this proposed navigation or connected workflow. Earlier presentation work remains uncommitted and has a known narrow-width layout issue; it is not complete. Static document/path checks and diff hygiene are the only completion checks for this report.

## 12. Open Questions

1. **Material changes after issue/award:** should an amended request remain one versioned sourcing exercise, or cancel/reissue with supplier acknowledgement? How should an existing recommendation/commitment be handled? Current implementation provides no complete amendment operation.
2. **RFP return for revision:** should Lead Planner return only the recommendation, request a revised quote from the same supplier, or both? These require different supplier-facing consequences; do not treat them as the same action.
3. **Planner-recorded late quotes:** should entering an offline quote after the response deadline be allowed with an explicit reason? Supplier submission applies a deadline guard that the inspected planner recording path does not mirror.
4. **Legacy provider links:** PROVIDER_INVITATION / PROVIDER_ASSIGNMENT notifications currently land on Vendors. The old route must remain usable; the intended mapping for every legacy assignment record is unclear from the current register implementation.
5. **Delivery and settlement policy:** this review preserves service acceptance and financial settlement as separate outcomes. Any requirement to block package closure on unpaid/unfinished supplier obligations needs its own explicit rule, not an inferred consequence of merging navigation.

These questions do not prevent agreeing on one Services navigation entry, a shared register, scoped actions and existing canonical detail. They do constrain the later amendment and approval-revision implementation.

[NAV]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/event-workspace/utilities/event-navigation.ts:137
[SERVICES]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/service-engagements/components/services-view.tsx:174
[VENDORS]: #baseline-evidence
[DETAIL]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/service-engagements/components/service-workspace-view.tsx:650
[REGISTER]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/service-engagements/utilities/service-register-model.ts:71
[PHASES]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/delivery-packages/utilities/planner-language.ts:144
[AUTH]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/EventPermissions.java:629
[PROC-API]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/ProcurementController.java:33
[DELIVERY-API]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/PackageDeliveryController.java:1
[RESPONSES]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/ProcurementService.java:438
[SUPPLIER-API]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/providermgmt/interfaces/SupplierNetworkController.java:1
[ISSUE]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/ProcurementService.java:249
[INVITE]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/ProcurementService.java:267
[RECOMMEND]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/ProcurementService.java:667
[RFP-EDIT]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/ProcurementService.java:133
[SERVICE-EDIT]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageDeliveryService.java:638
[CANCEL]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageDeliveryService.java:887
[BOOKING]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageDeliveryService.java:350
[ACCEPTANCE]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageDeliveryService.java:578
[DOMAIN]: /home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/coordination/ServiceEngagement.java:1
[SCHEMA]: /home/i19n/Documents/development/personal/APP-001/server/src/main/resources/db/migration/V124__package_procurement_rfp.sql:1
[QUERY]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/procurement/hooks/use-planning.ts:202
[QUERY-DEFAULTS]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/infrastructure/query/query-client.ts:8
[DISCOVERY]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/procurement/components/rfp-builder/shortlist-rfp-vendor-dialog.tsx:1
[RFP-PANEL]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/procurement/components/rfp-builder/rfp-working-panel.tsx:760
[NOTIFICATIONS]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/notifications/utilities/notification-destination.ts:13
[FRONTEND-RULES]: /home/i19n/Documents/development/personal/APP-001/docs/rules/frontend.md:7
[SOURCING-ADR]: /home/i19n/Documents/development/personal/APP-001/docs/adrs/ADR-014-package-provider-service-sourcing-and-award.md:1
[ACCEPTANCE-ADR]: /home/i19n/Documents/development/personal/APP-001/docs/adrs/ADR-009-provider-service-acceptance-routes.md:1
[LOCK-ADR]: /home/i19n/Documents/development/personal/APP-001/docs/adrs/ADR-026-package-approval-lock-and-event-handover.md:17

[COMMERCIAL-QUERY]: /home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/delivery-packages/hooks/use-planning.ts:31
