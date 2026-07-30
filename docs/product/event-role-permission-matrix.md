# Event Role and Permission Matrix

Status: Active product reference  
Scope: Event-level authorization across the five lifecycle stages  
Lifecycle: Concept → Coordination → Control → Culmination → Closeout

This document is the reference for product decisions, frontend visibility, backend authorization, and future permission changes. It defines the active event roles and separates event governance from assigned-work access.

`Service Owner` is retired as an event role. Any legacy Service Owner records are migrated to Collaborator; service delivery remains represented by package assignments, provider engagements, vendors, and package deliverables. The legacy column in Matrix 2 is retained only as a migration reference and is not assignable.

## Core authorization rule

Event roles determine governance authority. Assignment scope determines what a person may edit inside the event.

A collaborator assigned to one package, service, or task does not gain broad event editing rights. Their access remains limited to the assigned package, service, deliverables, tasks, procurement work, risks, and closeout items.

Permission labels used below:

- **Full access** — may view and mutate the complete area, subject to organization policy.
- **Manage** — may create, edit, assign, approve, or transition the area as described.
- **Assigned only** — may mutate only records explicitly assigned to the user or their owned service/package.
- **Review/comment** — may view, comment, request clarification, or provide review feedback without changing the authoritative record.
- **View** — read-only access.
- **No access** — the area or action is hidden and rejected by the backend.

## Matrix 1: Event area summary

| Event area | Everyone can see | Lead planner only | Assigned collaborator |
|---|---|---|---|
| Event Overview | Event facts, readiness, lifecycle stage, activity | Edit event details and manage event-level settings | Read-only event facts |
| Concept / Brief | Brief, UOB sections, AI questions, readiness state | Edit brief/UOB, answer questions, regenerate content, reopen Concept | Read-only unless explicitly assigned a Concept task |
| Concept approval | Approval status and history | Request/withdraw approval and approve internal Concept gates | View only; may comment if enabled |
| Coordination overview | Packages, services, dependencies, budget status | Create packages, assign owners, create dependencies, baseline Coordination | View relevant Coordination context |
| Package workspace | Assigned package details, deliverables, tasks, dependencies | Manage any package | Edit only assigned package work |
| Services | Service definitions, owner, status, readiness | Create/edit services, assign owners, change lifecycle | Edit only assigned service tasks, brief, and deliverables |
| Vendors / procurement | Vendor and RFP status relevant to the event | Create RFPs, shortlist vendors, issue RFPs, recommend/award | Manage only assigned package procurement work |
| Budget / commercials | Budget and commercial status | Edit budget, allocations, estimates, ledger, and guardrails | View only unless specifically granted commercial authority |
| Control Centre | Risks, issues, approvals, readiness, operational status | Resolve, assign, escalate, set due dates, approve gates | Resolve or update only assigned issues/work |
| Culmination / run of show | Run of show, schedule, live status | Change operational plan, transition lifecycle, manage critical controls | Update assigned live tasks only |
| Closeout | Closeout checklist, financial status, outstanding work | Reconcile, finalize, and close event | Complete assigned closeout items only |
| People / team | Team roster and roles | Invite, assign, change roles, and remove members | No team administration |
| Audit activity | Own relevant activity and normal event activity | Authorization audit, denied-access history, and revocation evidence | No authorization-audit access |

## Matrix 2: Complete seven-role matrix

| Area | Organization admin | Lead planner | Delivery lead | Service owner | Collaborator | Reviewer | Observer |
|---|---|---|---|---|---|---|---|
| Event overview | Full access | View and edit | View | View | View | View | View |
| Event-level settings | Manage | Manage | No access | No access | No access | No access | No access |
| Concept / Brief | View and manage | Edit, regenerate, answer questions, reopen | View and comment | View assigned service context | Read-only unless assigned | View and comment | View only |
| UOB sections | Edit | Edit | Comment | Edit assigned content if granted | Assigned sections only | Comment | View only |
| Concept approval | Approve, withdraw, govern | Request, withdraw, approve internal gates | Recommend and comment | Comment | Comment if enabled | Review and comment | View history |
| Coordination overview | Full access | Full governance | View and govern delivery | View relevant services | View relevant context | View | View |
| Packages | Create, assign, edit, archive | Create, assign, edit, archive | View and govern delivery | View assigned package | Edit assigned package only | View | View |
| Package deliverables | Full access | Manage all | Manage delivery outputs | Manage assigned outputs | Edit assigned deliverables | Review and comment | View |
| Package tasks | Full access | Assign and manage | Assign and manage delivery tasks | Manage assigned tasks | Update assigned tasks | Comment | View |
| Dependencies | Create, edit, waive, resolve | Create, edit, waive, resolve | Create and resolve delivery dependencies | Propose dependencies affecting owned service | Update assigned dependency work | Comment | View |
| Coordination baseline | Manage and approve | Create and baseline | Recommend readiness | Contribute evidence | Contribute assigned work | Review | View |
| Services | Full access | Create, edit, assign, archive | Govern delivery status | Manage owned services | Manage assigned service tasks | View and comment | View |
| Service deliverables | Full access | Manage all | Manage delivery outputs | Manage owned deliverables | Edit assigned deliverables | Review | View |
| Vendors | Full access | Create and manage | Manage operational vendor delivery | Manage vendors assigned to owned service | Manage assigned vendor work | View and comment | View |
| RFPs / procurement | Full access | Create, shortlist, issue, recommend, award | Manage delivery-related procurement | Manage procurement for owned service | Assigned procurement tasks only | Review and comment | View |
| Budget overview | Full access | View and govern | View delivery impact | View owned-service impact | View assigned-package impact | View | View |
| Budget editing | Full access | Edit allocations, estimates, ledger, guardrails | No access unless granted | No access unless granted | No access unless explicitly granted | No access | No access |
| Commercial approvals | Full access | Approve and manage | Recommend only | No access unless granted | No access | Review | View |
| Control Centre | Full access | Manage risks, issues, approvals, readiness | Manage operational risks and issues | Update owned-service issues | Update assigned issues | Review and comment | View |
| Risk management | Full access | Create, assign, resolve, escalate | Resolve delivery risks | Resolve owned-service risks | Update assigned risks | Comment | View |
| Operational approvals | Full access | Approve gates | Approve delivery gates | Recommend | No approval authority | Review | View |
| Culmination / run of show | Full access | Manage operational plan | Manage live delivery plan | Update owned-service activities | Update assigned live tasks | View and comment | View |
| Live operational controls | Full access | Manage critical controls | Manage operational controls | Manage owned-service controls | Assigned controls only | View | View |
| Lifecycle transitions | Full access | Transition lifecycle stages | Recommend or transition delivery stages if granted | No access | No access | No access | No access |
| Closeout checklist | Full access | Manage all items | Manage delivery closeout | Complete owned-service items | Complete assigned items | Review | View |
| Financial closeout | Full access | Reconcile and finalize | View delivery impact | Submit owned-service evidence | Submit assigned evidence | Review | View |
| Event closure | Full access | Close event | Recommend closure | No access | No access | No access | No access |
| People / team roster | Full access | Invite, assign, change roles, remove members | View team and recommend assignments | View team | View team | View team | View team |
| Role administration | Full access | Manage event roles | No access | No access | No access | No access | No access |
| Activity feed | Full event activity | Full event activity | Full relevant activity | Relevant activity | Relevant activity | Relevant activity | Read-only activity |
| Authorization audit | Full access | View authorization audit | No access unless granted | No access | No access | No access | No access |
| Denied-access history | Full access | View denied decisions and reasons | No access unless granted | No access | No access | No access | No access |
| Revocation evidence | Full access | View membership and authorization changes | No access unless granted | No access | No access | No access | No access |

## Role definitions

| Role | Primary responsibility | Permission scope |
|---|---|---|
| Organization admin | Organization-wide governance, compliance, and emergency intervention | Full access across events in the organization |
| Lead planner | Accountable owner of the event plan and lifecycle | Broad event-level governance and approval authority |
| Delivery lead | Converts the plan into executable operational delivery | Coordination, Control, Culmination, and delivery-focused authority |
| Collaborator | Contributes to assigned packages, services, tasks, or deliverables | Assigned-work access only |
| Reviewer | Reviews, comments on, and validates work | Read and review access; no mutation authority |
| Observer | Stakeholder visibility without operational authority | Read-only access |

## Implementation guidance

The frontend should use this matrix to decide whether a control is visible, disabled with an explanation, or rendered as read-only. The backend remains authoritative and must independently enforce every mutation.

When a permission is assignment-scoped, the authorization decision must evaluate both:

1. the user’s event role; and
2. the user’s relationship to the package, service, task, deliverable, procurement item, issue, or closeout item.

The UI must not infer authorization from a role label alone, and a hidden control must never be treated as a security boundary.

## Change checklist

Before changing this matrix, confirm:

- the affected lifecycle stage and business capability;
- whether the permission is event-wide or assignment-scoped;
- the backend action and resource policy;
- the frontend view, action, and guard behavior;
- audit and revocation implications;
- whether existing role assignments and migrations remain compatible.
