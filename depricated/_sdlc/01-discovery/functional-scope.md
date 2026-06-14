# Functional Scope

## MVP Scope (0–6 Months)

The MVP targets **corporate event planners** with a focused set of capabilities that deliver
the core value proposition: DAG-based event orchestration with real-time operational visibility.

### In Scope

#### Event Management
- Create, read, update, delete events
- Event metadata: name, description, type, date range, venue, timezone
- Event lifecycle states: `DRAFT` → `PLANNING` → `CONFIRMED` → `IN_PROGRESS` → `COMPLETED` → `CANCELLED`
- Clone event from existing (basic template)

#### DAG Task Management
- Create tasks with: name, description, assignee, estimated duration, deadline
- Define dependencies between tasks (predecessor → successor)
- Visual DAG editor (drag-and-drop to connect tasks)
- Visual dependency graph view (nodes and edges)
- Automated critical path calculation
- Task states: `PENDING` → `READY` → `IN_PROGRESS` → `COMPLETED` → `BLOCKED` → `CANCELLED`
- When a task completes, automatically mark dependent tasks as `READY`
- When a task is blocked, propagate "at risk" status to downstream tasks

#### Resource Management
- Define resources: venues, rooms, equipment, vendors
- Resource types with custom attributes
- Assign resources to tasks
- Resource conflict detection (same resource assigned to overlapping tasks)
- Resource availability tracking

#### Actor Management
- Add actors (team members, stakeholders) to an event
- Assign actors to tasks (assignee)
- Role-based permissions within an event: `OWNER`, `EDITOR`, `VIEWER`
- Actor availability tracking

#### Real-Time Operational Dashboard
- Live event status overview
- Task progress indicators (completed / total / blocked / at-risk)
- Critical path highlighting
- Resource utilization view
- Recent activity feed (who did what, when)
- WebSocket-driven real-time updates (no page refresh needed)

#### Notifications
- In-app notification bell with unread count
- Email notifications for:
  - Task assignment
  - Task becoming ready (dependency resolved)
  - Task deadline approaching
  - Task blocked
  - Event status change
- Notification preferences (per event, per notification type)

#### Timeline Visualization
- Gantt-style timeline with dependency arrows
- Critical path highlighting
- Zoom controls (day/week/month view)
- Drag tasks to adjust dates (with dependency constraint enforcement)

#### Audit Trail
- Immutable event log recording every action
- Who performed the action
- What changed (before/after)
- When it happened
- Filterable audit view

#### Multi-Tenancy
- Organization (tenant) creation and management
- User invitation to organization
- Complete data isolation between organizations
- Organization-level settings

### Out of Scope (MVP)

| Feature | Rationale |
|---|---|
| Wedding-specific features | Corporate events only for MVP validation |
| Vendor/external collaborator portal | Post-MVP; vendors managed as resources in MVP |
| Budget tracking and financial reporting | Post-MVP |
| Multi-event management dashboard | Post-MVP; single-event focus for MVP |
| Mobile native app | Responsive web only for MVP |
| Offline support | Post-MVP; adds significant architectural complexity |
| AI-assisted scheduling/optimization | Phase 3 |
| Event templates marketplace | Post-MVP; basic clone-from-existing is sufficient |
| Integration marketplace (Zapier, Slack, etc.) | Post-MVP |
| SSO / SAML | Post-MVP; email/password auth for MVP |
| White-labeling | Post-MVP |
| Workflow replayability | Post-MVP |
| Event sourcing / CQRS | Post-MVP (design with compatibility in mind) |
| Custom workflow automation (low-code) | Post-MVP |
| Reporting and analytics dashboard | Post-MVP |
| Document management (contracts, permits) | Post-MVP |

## Post-MVP Scope (6–18 Months)

### Growth Phase

- Event templates library (save and reuse event blueprints)
- Vendor portal (external collaborators with limited access)
- Multi-event management dashboard
- Budget tracking module
- Basic integrations (Google Calendar, Slack, Outlook)
- SSO / SAML authentication
- Advanced scheduling engine (auto-schedule with constraint solving)
- Mobile-responsive enhancements
- Reporting and analytics
- Document management for event artifacts

### Scale Phase (18–36 Months)

- AI-assisted timeline optimization
- Workflow replayability and forensics
- Mobile field operations app (React Native)
- White-label enterprise edition
- Integration marketplace / plugin architecture
- Advanced analytics and predictive modeling
- Scenario planning (what-if analysis)
- Automated vendor matching and recommendations

### Platform Phase (36+ Months)

- AI event designer (generate event plans from natural language description)
- Autonomous orchestration for routine events
- Marketplace for event blueprints (user-generated content monetization)
- IoT/sensor integration for physical event monitoring
- Digital twin for large-scale event simulation
- Cross-organization event collaboration
