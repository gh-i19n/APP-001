# Eventorch domain context

## Coordination approval

- Package approval (`READY`) is the Lead Planner's decision that one package
  is ready for the event plan. It does not approve or freeze the whole event
  plan.
- Coordination handover is the Lead Planner's approval of the complete
  Coordination baseline and transition into Control. Approved package plans
  become locked at this point, until event governance reopens a package.
- Package Leads can prepare and correct their assigned package while the event
  remains in Coordination. Their authority stays scoped to that package.
- If a plan change is made to an approved (`READY`) package before handover, it
  returns to `DRAFT`; the Package Lead must resubmit it for Lead Planner review.
