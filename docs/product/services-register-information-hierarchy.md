# Services and suppliers: implementation record

## Scope and evidence

The user reported crowded Services cards, then requested a subsystem review of Services, Vendors and their connected journey. The review found two registers of the same service needs; Vendors filtered to RFPs. The user authorized implementation of the unified journey on 25 October 2026.

This record supersedes the earlier presentation-only scope. The source review remains the pre-implementation baseline. ADR-027 records the implemented decisions.

## Product and behavior

- One Services navigation entry, titled Services & suppliers.
- All active / Sourcing / Delivery / History views share service identity and include both RFP and direct-booking routes.
- Search, status, package, coordinator and work-queue filters persist in the URL. Detail returns to the same filtered collection.
- The next action follows resource-specific permission. Reading service detail does not require sourcing permission.
- Approval, agreement confirmation, delivery, acceptance and history are distinct. Approved package definitions keep the existing lock/reopen/resubmit flow.
- Internal recommendation revision preserves supplier quote contents. The Lead Planner provides a reason; the coordinator/Package Lead receive a notification; the current reason and actor/time are persisted and past feedback is retained in activity details.
- An issued supplier name/brief is protected. An amendment/reissue journey remains undefined and unavailable.
- Archived services reject supplier writes through account and token entry alike. Dependency failures remain unavailable, not empty request data.

## Information timing

| Always visible | Available on demand |
| --- | --- |
| Service views, search, result count and permitted next action | Responsibility, status, package and coordinator filters; applied filters remain summarized |
| Package name, Package Lead and shown service count | Package reference, delivery approach, shown estimates, package forecast and funding |
| Service name, precise status, coordinator/approval owner, ready-by date, estimate and permitted action/read link | Full service brief and event coverage |
| Current task and four service milestones in detail | Supplier proposal detail, issued request, agreements, output evidence and commercial history |

Search matches in a reference, brief or coordinator reveal the matching detail. Filtered subtotals say Shown service estimates. Optional filters and disclosures reduce vertical crowding on narrow screens; necessary actions and content stay reachable.

## Screen and journey contract

| Surface | Outcome | Failure/recovery | Exit |
| --- | --- | --- | --- |
| Services register | Find a service by view, responsibility, status, package, coordinator or text | Independent retrieval notices, unavailable sourcing state, filter reset and retry | Service with return context; package for definition setup |
| Service workspace | See the current task and its owner, continue route-specific work | Read-only history, scoped controls, stored revision reason, dependency retry | Preserved register, owning package, Budget or Documents |
| RFP issue | Review scope, deadline and shortlist before opening invitations | Stay on review on rejection; refresh on uncertain outcome | Dismiss receipt, then invite individual suppliers |
| Supplier invitation | Review recipient and issued request, send one private link | Retain recipient on failure; preserve persisted DELIVERY_FAILED invitation for resend | Dismiss confirmed-send receipt and return to the service |
| Supplier recommendation/decision | Submit preference, approve commitment or return internal recommendation with reason | Preserve quote evidence and reason; refresh after conflict | Named next owner or agreement task |
| Direct-booking offer/decision | Submit provider, amount and PDF for a Lead Planner decision | Field help and retained entries; revision reason and resubmission | Approval wait, then agreement evidence |
| Delivery and acceptance | Continue existing execution/output evidence and acceptance rules | Existing evidence/permission guards | Accepted/history record; financial settlement remains separate |

## Implementation plan

1. Complete: shared phases, scoped actions, archived-response guard, recommendation handoffs/revision and forecast refresh.
2. Complete: unified navigation, compatibility route, contextual return links, disclosure and guided decisions.
3. Complete: static checks, rendered layout/interaction inspection and final diff review, with the verification limits below.

## Verification record

- Java compile passed after the backend changes.
- V178 applied successfully on the local development database; the original local backend subsequently reported schema version 178 current.
- Planner production build, planner lint, shared UI and API type checking, lint of the new shared compositions, formatting checks and git diff --check passed.
- Planner type checking reports existing errors in collaboration/tests/messages-model.test.ts and delivery-packages/tests/package-planning-model.test.ts. The subsequent run had no diagnostics in changed application code. These tests were not edited or executed.
- Browser: populated nine-service register, one Services sidebar entry, search URL changes, service entry and return preserving search, and the RFP issue review/cancel were inspected.
- Browser: optional filters use disclosure and the summary is compact on narrow screens. At 375 CSS pixels, the document width equalled the viewport width; expanded package facts wrapped. The requested 320-pixel inspection rendered at 355 pixels, so exact 320-pixel reflow is unverified. Temporary viewport overrides were reset.
- The backend development reload briefly lost controller mappings after incremental compilation. The temporary inspection backend was stopped when the original server reclaimed the port. A complete reload restored the original server and populated service APIs. After the user signed back in, the authenticated nine-service register rendered successfully and a desktop screenshot was saved at /tmp/eventorch-services-unified-desktop.jpg.
- The legacy Vendors URL returns HTTP 307 to Services with the Sourcing view selected.
- Modal focus restoration was repaired after inspection; its final behavior remains unverified in the browser.
- No automated tests were added or run. No supplier invitation, approval, award or quote submission was executed during inspection. Real cross-role handoffs, notification delivery, storage failures and concurrent writes remain unverified.
