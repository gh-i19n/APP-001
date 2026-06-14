# Stakeholder Analysis

## Stakeholder Map

| Stakeholder | Role | Relationship to Platform | Influence | Core Needs |
|---|---|---|---|---|
| **Event Planners** (Primary) | Direct user — plans, orchestrates, executes events | Daily active user | High (adoption driver) | Single source of truth, dependency management, real-time visibility, communication automation |
| **Event Owners / Clients** | Budget holder, event sponsor | Indirect user — views dashboards, receives reports | High (buyer) | ROI transparency, confidence in execution, post-event analytics, cost tracking |
| **Vendors / Suppliers** | External collaborators | Peripheral user — receives assignments, updates status | Medium | Clear requirements, timeline visibility, simple interface |
| **Operations Managers** | Oversee multiple events, allocate resources | Regular user — multi-event dashboards | Medium | Resource optimization, cross-event visibility, reporting |
| **Attendees** | End beneficiaries of the event | Not a platform user | Low (indirect) | Smooth event experience (indirectly through planner effectiveness) |
| **Platform Operators** (Us) | Build, maintain, operate the platform | System owner | Critical | Scalability, reliability, security, business model viability |
| **IT / Security Teams** (Buyer org) | Evaluate and approve SaaS procurement | Gatekeeper | Medium (procurement blocker) | SOC 2 compliance, data residency, SSO integration, RBAC |
| **Regulatory Bodies** | GDPR, CCPA, industry-specific compliance | External constraint | Medium | Data protection, audit trail, right-to-deletion |

## Stakeholder Communication Matrix

| Stakeholder | Communication Needs | Frequency | Channel |
|---|---|---|---|
| Event Planners | Feature updates, training, support | Weekly (active dev) / Monthly (stable) | In-app notifications, email, knowledge base |
| Event Owners | ROI reports, event summaries | Per-event | Automated reports, dashboard |
| Platform Operators | System health, incidents, capacity | Real-time (alerts) / Daily (dashboards) | PagerDuty, Grafana, Slack |
| IT / Security Teams | Compliance certifications, pentest reports | Quarterly / Annually | Security portal, trust center |

## Key Stakeholder Risks

| Risk | Stakeholder(s) | Mitigation |
|---|---|---|
| Event planners reject the tool as "too complex" | Event Planners | Heavy UX investment, progressive disclosure, templates for quick start |
| Event owners won't pay for unproven platform | Event Owners | Pilot program with early adopters, clear ROI metrics |
| IT security review blocks procurement | IT Teams | SOC 2 from day one, SSO, RBAC, data residency options |
| Vendors refuse to use another platform | Vendors | Email/SMS fallback (no vendor account required for basic interactions) |
