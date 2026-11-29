# Supplier network and workspace

## Product job

When a supplier receives multiple quote requests, they need one place to see what each planning team requested, the response deadline, and what they have already sent. Planners need a supplier's current business contact before adding it to a shortlist.

## Journey

1. A supplier registers its business and account. The form identifies which email and phone will be shown to planners. The account opens a quote-request workspace.
2. A planner sources a service. Eventorch registered suppliers are the first source, with business name, location, description, email and phone visible before selection. The planner can also use its saved provider list or external search.
3. Saving a registered supplier creates or reuses the planner's local provider record. Shortlisting and sending an invitation remain explicit actions. A sent invitation appears in the supplier account inbox because its candidate references the supplier organization.
4. The inbox groups requests by event and lists each service request separately. A supplier opens one request to read its scope and criteria, send a quote, or decline. They return to the inbox to work on another request.
5. A supplier with an older emailed link can sign in or register, return to that link, and add it to the inbox when the invitation address matches the account or business email. Once the link is validated, other unclaimed requests sent to the same address and supplier name join the inbox if the registered business name matches. The older link continues to work as a single-request entry point.

## Screen responsibilities

- Registration captures business details and account credentials, and explains directory visibility before submission.
- The request inbox answers “What needs my response?” and “Which event does this belong to?”. It separates service requests even when the event is the same.
- Request detail contains only the brief and the response controls for that request.
- Business profile lets the supplier update its directory contact details.
- Planner sourcing shows registered suppliers first, then saved suppliers, then external listings. Geoapify results are identified as external and may have no contact email.

## State and access rules

- An unauthenticated user sees the sign-in entry for the account workspace. A token holder can still open the request identified by that token.
- A supplier sees only candidates linked to its current supplier organization. A planner sees the registered directory through its own authenticated planner organization.
- A revoked, declined, responded, closed or overdue request remains in the inbox but offers no new quote submission.
- A failed quote submission retains the entered fields and shows an error. A successful submission refreshes the request and inbox state.
- A failed directory search or save shows recovery in place. External search remains a separate action rather than an automatic API call on every sourcing visit.

Registration gives suppliers an account and a usable directory profile. It does not assert identity verification, endorsement, response delivery, or permission to see another supplier's proposal.
