# Workstream → Service → Tool Alignment

> Maps every workstream service to the tool needed in its provider workspace.
> **Native** = Eventorch builds it. **Integrate** = embed a third-party tool.
> **Native + Integrate** = Eventorch owns the workflow shell; the tool is embedded inside it.
> Use this before scoping any workspace feature to avoid rebuilding what already exists.

---

## Shared Baseline Workstreams (all corporate event types)

### Venue & Space Planning
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Venue | RFP builder, proposal comparison, contract storage | Native | — |
| Accommodation *(multi-day)* | Room block tracker, delegate booking list | Native | — |

---

### Programme & Content
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Event Programme Management | Agenda / session builder, timeline view | Native | — |
| Speaker Management *(conditional)* | Speaker brief form, submission portal, logistics checklist | Native | — |

> The agenda builder feeds directly into the execution run-of-show — must be native.

---

### Registration & Delegate Management
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Registration | Form builder, attendee list, confirmation email, badge generation | Native | — |

---

### Catering & Hospitality
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Catering | Menu brief, dietary requirements manager, delivery confirmation | Native | — |

> Physical execution is external. Eventorch owns the brief → confirmation workflow only.

---

### AV, Production & Event Technology
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| AV Production | Technical spec form, equipment list, setup checklist | Native | — |
| Event Technology | Streaming, polling, virtual platform | Integrate | Zoom / Teams / StreamYard; Slido / Mentimeter |

---

### Branding, Print & Signage
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Branding & Signage | Design brief, asset upload + approval, print spec | Native + Integrate | Canva / Figma (design); Eventorch owns brief + approval |

---

### Communications & Marketing
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Communications | Email campaign builder, contact list | Integrate | Mailchimp / SendGrid |
| Photography & Videography *(conditional)* | Shot list brief, asset delivery, approval | Native | — |

---

### Travel, Accommodation & Transport
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Accommodation *(multi-day)* | Room block tracker, booking manifest | Native | — |
| Transport & Logistics *(conditional)* | Transfer schedule, delegate manifest, vehicle assignment | Native | — |

---

### Risk, Compliance & Sustainability
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Insurance & Compliance | Document vault, compliance checklist, deadline tracker | Native | — |
| Security & Access Control *(large audience)* | Access list, briefing doc, zone plan | Native | — |
| Sustainability Reporting *(conditional)* | ESG data form, reporting template | Native lite | — |

---

### Stakeholder Governance
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Stakeholder Register | Stakeholder list, influence/interest matrix, communication log | Native | — |

---

### Budget & Financial Control
| Service | Tool needed | Approach | Integration target |
|---|---|---|---|
| Budget Tracking & Reporting | Line-item budget builder, actuals tracker, variance view | Native | — |
| Procurement & PO Management | PO creation, approval workflow, vendor PO log | Native | — |
| Invoice & Payment Management | Invoice submission, payment status, planner approval gate | Native | — |
| Post-Event Financial Reconciliation | Budget vs. actuals close-out report | Native | — |

> The entire finance workstream must be native — it is the data model for cross-service cost tracking.

---

## Subtype-Specific Workstreams

### Product Launch
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Product Demo & Messaging | Product Demo Station | Native | — |
| Product Demo & Messaging | Lead Capture Pipeline | Integrate | Salesforce / HubSpot |
| Product Demo & Messaging | Early Adopter Programme | Native | — |
| Media & PR | Reveal Film | Native | — |
| Media & PR | Media & Press Pack | Native | — |
| Media & PR | Investor Briefings | Native | — |

---

### Awards Gala
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Awards Protocol | Awards Protocol | Native | — |
| Awards Protocol | Trophy Fabrication | Native | — |
| Entertainment & Stage | MC / Host | Native | — |
| Entertainment & Stage | Entertainment Production | Native | — |
| Entertainment & Stage | Gala Protocol | Native | — |

---

### Leadership Summit
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Strategy Content | Strategy Content Curation | Native + Integrate | Google Docs (collaborative drafting) |
| Strategy Content | Summit Output Publication | Native | — |
| Executive Alignment | Executive Briefings | Native | — |
| Executive Alignment | Confidentiality Controls | Native | — |

---

### Annual General Meeting
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Governance & Voting | Shareholder Registration | Native | — |
| Governance & Voting | Voting Mechanism | Integrate | Poll Everywhere / Lumi (e-voting) |
| Governance & Voting | Minute Taking | Integrate | Notion / Google Docs |
| Governance & Voting | Governance Documentation | Native | — |
| Governance & Voting | Regulatory Filings | Native | — |
| Shareholder Comms | Shareholder Communications | Integrate | Mailchimp / SendGrid |

---

### Training & Workshop
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Learning Design | Learning Design | Integrate | LMS (Moodle / Teachable) |
| Learning Design | Training Materials | Native | — |
| Learning Design | Assessment & Certification | Integrate | LMS |
| Facilitator Management | Facilitator Management | Native | — |

---

### Trade Show / Expo
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Exhibitor Management | Exhibitor Management | Native | — |
| Exhibitor Management | Sponsor Activations | Native | — |
| Exhibitor Management | Lead Scanners | Out of scope | Hardware-dependent |
| Booth & Floor Plan | Floor Plan Design | Integrate | Social Tables / Allseated |
| Booth & Floor Plan | Stand Build | Native | — |

---

### Investor Event
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Investor Relations | IR Collateral | Native | — |
| Investor Relations | Analyst Briefings | Native | — |
| Investor Relations | 1:1 Scheduling | Integrate | Calendly / Google Calendar |
| Regulatory Disclosure | Financial Disclosure | Native | — |
| Regulatory Disclosure | Regulatory Disclosure | Native | — |

---

### Press Briefing
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Media Relations | Media List Management | Native | — |
| Media Relations | Press Kit | Native | — |
| Media Relations | Embargo Management | Native | — |
| Media Relations | Post-Briefing Distribution | Integrate | Mailchimp / SendGrid |
| Spokesperson Prep | Spokesperson Preparation | Native | — |

---

### Recruitment Event
| Workstream | Service | Approach | Integration target |
|---|---|---|---|
| Candidate Pipeline | Candidate Management | Integrate | Greenhouse / Lever (ATS) |
| Candidate Pipeline | Assessment Stations | Native | — |
| Candidate Pipeline | Post-Event Pipeline | Integrate | ATS |
| Employer Branding | Employer Branding | Native | — |

---

## Reusable Physical Service Workflow

Every physical external service — Venue, Catering, AV Production, Branding, Transport,
Security, Photography, Catering, Trophy Fabrication, Stand Build — follows the same
provider workspace flow. Build this once, parameterize per service category.

```
COORDINATION PHASE
──────────────────
1. Brief
   └─ Planner publishes a structured service brief to the provider workspace.
      Fields are derived from the plan: scope, requirements, constraints, timeline.

2. Requirements
   └─ Provider reviews and acknowledges requirements.
      Planner can add/edit requirements; provider flags blockers.

3. Proposal / Quote
   └─ Provider submits pricing, line items, scope confirmation, terms.
      Planner reviews, negotiates, accepts or rejects.

4. Document Vault
   └─ Both parties upload binding documents:
      contracts, insurance certs, H&S docs, licences, POs.
      Each document has an owner, status (pending / uploaded / verified), and expiry.

5. Delivery Checklist
   └─ Structured list of physical deliverables with due dates and owners.
      Provider confirms each item. Planner sees completion status across all services.

6. Invoice
   └─ Provider raises invoice against the confirmed scope.
      Routes to planner's Invoice & Payment Management service for approval and payment.

EXECUTION PHASE (live event)
─────────────────────────────
7. On-site Status
   └─ Provider marks arrival, setup complete, ready.
      Planner sees real-time status in run-of-show view.
      Provider flags incidents; planner responds.
```

**What changes per service category:**
- Brief fields (a catering brief has dietary fields; a venue brief has capacity and AV requirements)
- Delivery checklist items (venue: site visit, contract signed, layout confirmed; catering: tasting done, final menu locked, dietary confirmed)
- Document types (venue: hire agreement; AV: equipment manifest; security: SIA licence)

Everything else — the flow, the state machine, the workspace UI shell — is identical.

---

## Native Build Summary (priority order)

These must be built by Eventorch — they are the coordination data model:

| Priority | Tool | Serves |
|---|---|---|
| 1 | Agenda / session builder | Programme workstream + run of show |
| 2 | Registration form builder | Registration service |
| 3 | RFP + proposal flow | Venue + all physical external services |
| 4 | Budget line-item builder | Budget workstream |
| 5 | Document vault | Compliance, contracts, assets across all workstreams |
| 6 | Stakeholder register | Governance workstream |
| 7 | Brief → delivery checklist | All physical services (catering, AV, branding, etc.) |
| 8 | Exhibitor portal | Trade show subtype |
| 9 | Media list + press kit manager | PR subtype |
| 10 | Post-event financial reconciliation | Budget workstream |

## Integration Summary

All integrations follow one of three patterns. The goal in every case is that
**the planner never leaves Eventorch**. Pattern choice is driven by what the
third-party tool's SDK supports — not preference.

---

### Pattern 1 — SDK / iframe embed
The tool's UI renders **inside** the Eventorch workspace panel.

| Tool | Embed mechanism | Serves | Workstream(s) |
|---|---|---|---|
| Zoom | Zoom Web SDK | Virtual meetings, hybrid streaming | AV & Event Technology |
| Slido | iframe widget | Live polling, Q&A | Event Technology, Programme |
| Poll Everywhere | iframe widget | AGM live polling | Governance & Voting |
| Canva | Canva Embed SDK | Design asset creation | Branding & Signage |
| Calendly | Inline embed widget | 1:1 scheduling | Investor Relations |

---

### Pattern 2 — API-powered native UI
Eventorch **builds the UI**. The third-party API handles delivery or data sync
in the background. Planner sees only Eventorch's interface — the provider is invisible.

| Tool | Eventorch builds | API handles | Workstream(s) |
|---|---|---|---|
| Mailchimp / SendGrid | Email composer, contact list, send status | Email delivery + open/click analytics | Communications, Shareholder Comms |
| Salesforce / HubSpot | Lead capture form, pipeline status view | Lead record sync | Product Launch |
| ATS (Greenhouse / Lever) | Candidate list, application status | Candidate data sync | Recruitment Event |
| LMS (Moodle / Teachable) | Course assignment, completion tracker | Enrolment + completion sync | Training workstream |

---

### Pattern 3 — Replaced with native build
These tools have no clean embed story. Building natively is lighter and keeps
planners in the app without auth friction.

| Tool replaced | Problem | Eventorch builds instead |
|---|---|---|
| Google Docs / Notion | iframe edit requires full Google/Notion sign-in; messy auth | Native rich text editor (TipTap) for collaborative content |
| Figma | No user-facing embed SDK | Dropped — Canva (Pattern 1) covers the design use case |
| Social Tables / Allseated | Partner API only, no iframe | Native lite floor plan builder (drag-and-drop grid) |
| Teams / StreamYard | Heavier SDK; Zoom covers the use case | Zoom Web SDK is the single streaming integration |
